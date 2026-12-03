// Attachment previews: an image shows a thumbnail, an audio file a player (spec 002 US4 attachments).
import { describe, expect, test } from 'vitest'
import { filePreview } from './files'

const folder = 'c0000000-0000-4000-8000-000000000001/c0000000-0000-4000-8000-000000000002'

describe('filePreview', () => {
  test('images from the allow-list preview as images', () => {
    for (const ext of ['jpg', 'png', 'webp', 'gif']) {
      expect(filePreview(`${folder}/a.${ext}`)).toBe('image')
    }
  })

  test('audio from the allow-list previews as audio', () => {
    for (const ext of ['mp3', 'm4a', 'aac', 'ogg', 'wav', 'webm']) {
      expect(filePreview(`${folder}/a.${ext}`)).toBe('audio')
    }
  })

  test('PDFs and anything else have no inline preview', () => {
    expect(filePreview(`${folder}/a.pdf`)).toBeNull()
    expect(filePreview(`${folder}/a.bin`)).toBeNull()
  })

  test('the stored extension decides, whatever its case', () => {
    expect(filePreview(`${folder}/a.JPG`)).toBe('image')
  })
})
