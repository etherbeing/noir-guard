import { describe, it, expect } from 'vitest'
import { cn } from './utils'

describe('utils', () => {
  describe('cn', () => {
    it('merges class names correctly', () => {
      expect(cn('class1', 'class2')).toBe('class1 class2')
    })

    it('handles conditional classes', () => {
      expect(cn('class1', true && 'class2', false && 'class3')).toBe('class1 class2')
    })

    it('handles empty inputs', () => {
      expect(cn()).toBe('')
      expect(cn('', 'class1', '')).toBe('class1')
    })

    it('handles array inputs', () => {
      expect(cn(['class1', 'class2'])).toBe('class1 class2')
    })

    it('handles object inputs', () => {
      expect(cn({ 'class1': true, 'class2': false })).toBe('class1')
    })
  })
})