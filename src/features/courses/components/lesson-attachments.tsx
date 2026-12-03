'use client'

import { Download, ExternalLink, FileText, X } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useOnline } from '@/components/shared/use-online'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { useKeptMedia } from '@/lib/offline/keep-course'
import type { Resource } from '../types'

// A lesson's files and links for the student (screen 10-Lesson). An image shows a thumbnail and opens
// full size in a viewer; audio plays in the row; a PDF opens in the browser's viewer. Every file has a
// Download button, which asks the file route for Content-Disposition: attachment (`?download=1`).
// Offline (spec 008 US2 scenario 1), a file this device didn't keep can't open, preview or download.

const rowClass =
  'flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 pl-4 text-left outline-none hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset'

const downloadUrl = (url: string) => `${url}?download=1`

function useFileSize() {
  const format = useFormatter()
  return (bytes: number) =>
    bytes < 1024
      ? format.number(bytes, { style: 'unit', unit: 'byte', unitDisplay: 'short' })
      : bytes < 1024 * 1024
        ? format.number(bytes / 1024, {
            style: 'unit',
            unit: 'kilobyte',
            unitDisplay: 'short',
            maximumFractionDigits: 0,
          })
        : format.number(bytes / (1024 * 1024), {
            style: 'unit',
            unit: 'megabyte',
            unitDisplay: 'short',
            maximumFractionDigits: 1,
          })
}

export function LessonAttachments({
  courseId,
  attachments,
}: {
  courseId: string
  attachments: Resource[]
}) {
  const t = useTranslations('lessonView')
  const isOnline = useOnline()
  const kept = useKeptMedia(courseId)

  return (
    <section aria-labelledby="attachments-heading" className="flex flex-col gap-3">
      <h2 id="attachments-heading" className="font-semibold">
        {t('attachments')}
      </h2>
      <ul className="overflow-hidden rounded-3xl border bg-card">
        {attachments.map((resource) => (
          <li key={resource.id} className="border-b last:border-b-0">
            {resource.kind === 'link' ? (
              <LinkRow resource={resource} />
            ) : (
              <FileRow
                resource={resource}
                isOnline={isOnline}
                isAvailable={isOnline || kept.has(resource.url)}
              />
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

function LinkRow({ resource }: { resource: Resource }) {
  const t = useTranslations('lessonView')
  return (
    <a
      href={resource.url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className={`${rowClass} pr-4`}
    >
      <ExternalLink className="size-5 shrink-0 text-primary" aria-hidden />
      <span className="min-w-0 flex-1 truncate font-medium">{resource.name}</span>
      <span className="shrink-0 text-sm text-muted-foreground">{t('opensInNewTab')}</span>
    </a>
  )
}

function FileRow({
  resource,
  isOnline,
  isAvailable,
}: {
  resource: Resource
  isOnline: boolean
  isAvailable: boolean
}) {
  const t = useTranslations('lessonView')
  const pwa = useTranslations('pwa')
  const size = useFileSize()
  const label = (
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="truncate font-medium">{resource.name}</span>
      <span className="text-sm text-muted-foreground">
        {!isAvailable ? pwa('notOffline') : resource.sizeBytes !== null && size(resource.sizeBytes)}
      </span>
    </span>
  )
  const isImage = isAvailable && resource.preview === 'image'

  return (
    <>
      <div className="flex items-center pr-2">
        {isImage ? (
          <ImageViewer resource={resource} isOnline={isOnline}>
            <button
              type="button"
              className={rowClass}
              aria-label={t('openImage', { name: resource.name })}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- a signed Storage redirect */}
              <img
                src={resource.url}
                alt=""
                loading="lazy"
                className="size-12 shrink-0 rounded-xl border bg-muted object-cover"
              />
              {label}
            </button>
          </ImageViewer>
        ) : (
          <a href={resource.url} target="_blank" rel="noopener" className={rowClass}>
            <FileText className="size-5 shrink-0 text-primary" aria-hidden />
            {label}
          </a>
        )}
        {/* Downloads always go to the network: the worker doesn't keep them (src/app/sw.ts). */}
        {isOnline && <DownloadButton resource={resource} />}
      </div>
      {isAvailable && resource.preview === 'audio' && (
        <audio controls preload="none" src={resource.url} className="w-full px-4 pb-3">
          {resource.name}
        </audio>
      )}
    </>
  )
}

function DownloadButton({ resource }: { resource: Resource }) {
  const t = useTranslations('lessonView')
  return (
    <Button asChild variant="ghost" size="icon-touch" className="shrink-0 text-muted-foreground">
      <a href={downloadUrl(resource.url)} aria-label={t('downloadFile', { name: resource.name })}>
        <Download aria-hidden />
      </a>
    </Button>
  )
}

/** Full-size image with its name, Download and Close; the trigger is the row itself. */
function ImageViewer({
  resource,
  isOnline,
  children,
}: {
  resource: Resource
  isOnline: boolean
  children: React.ReactNode
}) {
  const t = useTranslations('lessonView')
  const common = useTranslations('common')
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="flex flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- a signed Storage redirect */}
        <img
          src={resource.url}
          alt={resource.name}
          className="max-h-[70dvh] w-full bg-muted object-contain"
        />
        <div className="flex min-w-0 items-center gap-2 p-3 pl-4">
          <DialogTitle className="min-w-0 flex-1 truncate text-base font-medium">
            {resource.name}
          </DialogTitle>
          {isOnline && (
            <Button asChild size="touch">
              <a href={downloadUrl(resource.url)}>
                <Download aria-hidden /> {t('download')}
              </a>
            </Button>
          )}
          <DialogClose asChild>
            <Button variant="ghost" size="icon-touch" aria-label={common('close')}>
              <X aria-hidden />
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  )
}
