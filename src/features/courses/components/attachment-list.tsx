'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FileText, Link2, Loader2, PlayCircle, Plus, Upload, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useId, useState, type ChangeEvent } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { AdaptiveSheetContent } from '@/components/shared/bottom-sheet'
import { Field, inputClass } from '@/components/shared/field'
import { Segmented } from '@/components/shared/segmented'
import { parseYouTube } from '@/components/shared/youtube'
import { YouTubeEmbed } from '@/components/shared/youtube-embed'
import { useNeedsConnection } from '@/components/shared/use-needs-connection'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Sheet,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { ActionResultError, unwrap } from '@/lib/result'
import { useErrorMessage, useValidationMessage } from '@/lib/use-error-message'
import { addLessonResource, removeLessonResource } from '../lesson-actions'
import { lessonKeys } from '../queries'
import {
  ALLOWED_MIME_TYPES,
  linkResourceSchema,
  videoResourceSchema,
  type ResourceInput,
} from '../schemas'
import type { AdminLesson, Resource } from '../types'
import { checkFile, discardUpload, uploadLessonFile } from '../upload'

// Attachments of a lesson (screen 20-AdminLessonEdit; data-model.md LessonResource.kind
// file | link | video): chips with name and ×, and "+ File, link or video" (a sheet: upload a file,
// or a link or YouTube video with a title). Removing deletes the row and the file at once
// (data-model.md › LessonResource).

type UrlKind = 'link' | 'video'
type UrlResourceInput = z.input<typeof linkResourceSchema> | z.input<typeof videoResourceSchema>
type UrlResourceFields = z.output<typeof linkResourceSchema> | z.output<typeof videoResourceSchema>
type UrlValues = { name: string; url: string }

const RESOURCE_ICONS = { file: FileText, link: Link2, video: PlayCircle }

/** Adds a recorded resource to the cached lesson. */
export function useAddResource(lessonId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (resource: ResourceInput) => {
      const result = await addLessonResource({ lessonId, resource })
      if (!result.ok && 'storagePath' in resource) await discardUpload(resource.storagePath)
      return unwrap(result)
    },
    onSuccess: (resource) =>
      queryClient.setQueryData<AdminLesson>(lessonKeys.admin(lessonId), (lesson) =>
        lesson ? { ...lesson, resources: [...lesson.resources, resource] } : lesson,
      ),
  })
}

export function AttachmentList({
  courseId,
  lessonId,
  resources,
}: {
  courseId: string
  lessonId: string
  /** file, link and video resources (inline images and audio live in the Markdown) */
  resources: Resource[]
}) {
  const t = useTranslations('lessonEditor')
  const errorMessage = useErrorMessage()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const uid = useId()
  // Adding and removing attachments needs the server (spec 008 R14).
  const connection = useNeedsConnection()

  const remove = useMutation({
    mutationFn: async (resource: Resource) =>
      unwrap(await removeLessonResource({ resourceId: resource.id })),
    onSuccess: (_data, resource) => {
      queryClient.setQueryData<AdminLesson>(lessonKeys.admin(lessonId), (lesson) =>
        lesson
          ? { ...lesson, resources: lesson.resources.filter((r) => r.id !== resource.id) }
          : lesson,
      )
      toast.success(t('attachmentRemoved'))
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  return (
    <section aria-labelledby={`${uid}attachments-heading`} className="flex flex-col gap-3">
      <h2 id={`${uid}attachments-heading`} className="font-semibold">
        {t('attachments')}
      </h2>
      <ul className="flex flex-wrap gap-2">
        {resources.map((resource) => {
          const Icon =
            resource.kind === 'link' || resource.kind === 'video'
              ? RESOURCE_ICONS[resource.kind]
              : RESOURCE_ICONS.file
          return (
            <li
              key={resource.id}
              className="flex max-w-full items-center rounded-2xl border bg-card pl-4"
            >
              <Icon aria-hidden className="mr-2 size-4 shrink-0 text-muted-foreground" />
              <a
                href={resource.url}
                target="_blank"
                rel={resource.kind === 'file' ? 'noopener' : 'noopener noreferrer nofollow'}
                className="min-w-0 truncate py-3 underline-offset-4 hover:underline"
              >
                {resource.name}
              </a>
              <Button
                type="button"
                variant="ghost"
                size="icon-touch"
                aria-label={t('removeAttachment', { name: resource.name })}
                disabled={
                  connection.disabled || (remove.isPending && remove.variables?.id === resource.id)
                }
                aria-describedby={connection.describedBy}
                onClick={() => remove.mutate(resource)}
              >
                <X aria-hidden />
              </Button>
            </li>
          )
        })}
        <li>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="h-12 rounded-2xl border-dashed px-4 text-base"
                disabled={connection.disabled}
                aria-describedby={connection.describedBy}
              >
                <Plus aria-hidden /> {t('addAttachment')}
              </Button>
            </SheetTrigger>
            <AdaptiveSheetContent>
              <SheetHeader>
                <SheetTitle>{t('sheetTitle')}</SheetTitle>
                <SheetDescription>{t('sheetDescription')}</SheetDescription>
              </SheetHeader>
              {open && (
                <AddAttachment
                  courseId={courseId}
                  lessonId={lessonId}
                  onDone={() => setOpen(false)}
                />
              )}
            </AdaptiveSheetContent>
          </Sheet>
        </li>
      </ul>
    </section>
  )
}

function AddAttachment({
  courseId,
  lessonId,
  onDone,
}: {
  courseId: string
  lessonId: string
  onDone: () => void
}) {
  const t = useTranslations('lessonEditor')
  const errorMessage = useErrorMessage()
  const [kind, setKind] = useState<'file' | UrlKind>('file')
  // What the Admin typed on the Link tab, carried over when they switch a YouTube link to Video.
  const [carried, setCarried] = useState<UrlValues | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const add = useAddResource(lessonId)
  const connection = useNeedsConnection()

  const upload = useMutation({
    mutationFn: async (file: File) =>
      add.mutateAsync(await uploadLessonFile({ courseId, lessonId, file, kind: 'file' })),
    onSuccess: onDone,
    onError: (error) => setFileError(errorMessage(error)),
  })

  function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const problem = checkFile(file)
    if (problem) {
      setFileError(errorMessage(new ActionResultError(problem)))
      return
    }
    setFileError(null)
    upload.mutate(file)
  }

  return (
    <div className="flex flex-col gap-5 px-4 pb-6">
      <Segmented
        name="attachment-kind"
        legend={t('attachmentType')}
        value={kind}
        onChange={setKind}
        options={[
          { value: 'file', label: t('typeFile') },
          { value: 'link', label: t('typeLink') },
          { value: 'video', label: t('typeVideo') },
        ]}
      />
      {kind === 'file' ? (
        <div className="flex flex-col gap-2">
          <label
            className="relative flex min-h-13 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed bg-card px-4 font-medium has-focus-visible:ring-3 has-focus-visible:ring-ring/50 has-disabled:opacity-60"
            aria-busy={upload.isPending}
          >
            {upload.isPending ? (
              <Loader2 aria-hidden className="size-5 animate-spin" />
            ) : (
              <Upload aria-hidden className="size-5" />
            )}
            {upload.isPending ? t('uploading') : t('chooseFile')}
            <input
              type="file"
              accept={ALLOWED_MIME_TYPES.join(',')}
              className="sr-only"
              aria-label={t('chooseFile')}
              disabled={connection.disabled || upload.isPending}
              aria-describedby={connection.describedBy}
              onChange={onFile}
            />
          </label>
          <p className="text-sm text-muted-foreground">{t('fileHint')}</p>
          {fileError && (
            <p role="alert" className="text-sm text-destructive">
              {fileError}
            </p>
          )}
        </div>
      ) : (
        <UrlResourceForm
          key={kind}
          kind={kind}
          initial={carried}
          add={add}
          onDone={onDone}
          onUseVideo={(values) => {
            setCarried(values)
            setKind('video')
          }}
        />
      )}
    </div>
  )
}

const URL_FORMS = {
  link: {
    schema: linkResourceSchema,
    title: 'linkTitle',
    url: 'linkUrl',
    placeholder: 'https://',
    submit: 'addLink',
  },
  video: {
    schema: videoResourceSchema,
    title: 'videoTitle',
    url: 'videoUrl',
    placeholder: 'https://www.youtube.com/watch?v=…',
    submit: 'addVideo',
  },
} as const

/**
 * A link or a YouTube video (spec 002 FR-004): the address first, then a title. A video shows its
 * player as soon as the address is a YouTube link, so the Admin sees it's the right one; a YouTube
 * address on the Link tab offers to add it as a video instead.
 */
function UrlResourceForm({
  kind,
  initial,
  add,
  onDone,
  onUseVideo,
}: {
  kind: UrlKind
  initial: UrlValues | null
  add: ReturnType<typeof useAddResource>
  onDone: () => void
  onUseVideo: (values: UrlValues) => void
}) {
  const t = useTranslations('lessonEditor')
  const errorMessage = useErrorMessage()
  const validation = useValidationMessage()
  const uid = useId()
  const connection = useNeedsConnection()
  const form = URL_FORMS[kind]
  const { register, handleSubmit, formState, control, getValues } = useForm<
    UrlResourceInput,
    unknown,
    UrlResourceFields
  >({
    resolver: zodResolver(form.schema),
    defaultValues: { kind, name: initial?.name ?? '', url: initial?.url ?? '' },
  })
  const { errors } = formState
  const url = useWatch({ control, name: 'url' })
  const video = parseYouTube(url.trim())

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={handleSubmit((values) => {
        if (connection.disabled) return
        add.mutate(values, {
          onSuccess: onDone,
          onError: (error) => toast.error(errorMessage(error)),
        })
      })}
    >
      <Field id={`${uid}url`} label={t(form.url)} error={validation(errors.url?.message)}>
        <Input
          id={`${uid}url`}
          type="url"
          inputMode="url"
          autoComplete="off"
          placeholder={form.placeholder}
          className={inputClass}
          aria-invalid={!!errors.url}
          {...register('url')}
        />
      </Field>
      {kind === 'video' &&
        (video ? (
          <YouTubeEmbed
            video={video}
            href={url}
            title={t('videoPreview')}
            linkText={url}
            className="my-0"
          />
        ) : (
          <p className="flex items-center gap-3 rounded-2xl border border-dashed px-4 py-3 text-sm text-muted-foreground">
            <PlayCircle aria-hidden className="size-5 shrink-0" />
            {t('videoPreviewEmpty')}
          </p>
        ))}
      {kind === 'link' && video && (
        <div className="flex flex-col gap-3 rounded-2xl bg-muted p-4 text-sm">
          <p className="flex items-start gap-3">
            <PlayCircle aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
            {t('linkIsVideo')}
          </p>
          <Button
            type="button"
            variant="outline"
            className="h-11 self-start rounded-2xl"
            onClick={() => onUseVideo({ name: getValues('name'), url: url.trim() })}
          >
            {t('useVideo')}
          </Button>
        </div>
      )}
      <Field id={`${uid}name`} label={t(form.title)} error={validation(errors.name?.message)}>
        <Input
          id={`${uid}name`}
          className={inputClass}
          aria-invalid={!!errors.name}
          {...register('name')}
        />
      </Field>
      <Button
        type="submit"
        size="xl"
        disabled={connection.disabled || add.isPending}
        aria-describedby={connection.describedBy}
      >
        {t(form.submit)}
      </Button>
    </form>
  )
}
