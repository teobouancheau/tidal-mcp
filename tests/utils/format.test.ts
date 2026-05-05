import { describe, it, expect } from 'vitest';
import {
  textContent,
  formatDuration,
  formatTrack,
  formatPagination,
  formatMutationResult,
} from '../../src/utils/format.js';

describe('textContent', () => {
  it('wraps text in MCP response format', () => {
    const result = textContent('hello');
    expect(result).toEqual({
      content: [{ type: 'text', text: 'hello' }],
    });
  });
});

describe('formatDuration', () => {
  it('formats ISO 8601 duration with hours', () => {
    expect(formatDuration('PT1H2M30S')).toBe('1:02:30');
  });

  it('formats ISO 8601 duration without hours', () => {
    expect(formatDuration('PT3M45S')).toBe('3:45');
  });

  it('formats seconds only', () => {
    expect(formatDuration('PT30S')).toBe('0:30');
  });

  it('returns empty string for non-string', () => {
    expect(formatDuration(undefined)).toBe('');
    expect(formatDuration(null)).toBe('');
  });

  it('returns raw value for non-ISO format', () => {
    expect(formatDuration('unknown')).toBe('unknown');
  });
});

describe('formatTrack', () => {
  it('formats track with all fields', () => {
    const track = {
      id: '1',
      type: 'tracks',
      title: 'Get Lucky',
      artists: [{ name: 'Daft Punk' }],
      albums: [{ name: 'Random Access Memories' }],
      duration: 'PT6M7S',
      isrc: 'USQX91300105',
      bpm: 116,
      popularity: 0.85,
      explicit: false,
    };

    const result = formatTrack(track);
    expect(result).toContain('Get Lucky');
    expect(result).toContain('Daft Punk');
    expect(result).toContain('Random Access Memories');
    expect(result).toContain('6:07');
    expect(result).toContain('USQX91300105');
    expect(result).toContain('116');
  });
});

describe('formatPagination', () => {
  it('returns empty string when no cursor', () => {
    expect(formatPagination()).toBe('');
    expect(formatPagination(undefined)).toBe('');
  });

  it('returns cursor info', () => {
    const result = formatPagination('abc123');
    expect(result).toContain('abc123');
    expect(result).toContain('cursor');
  });
});

describe('formatMutationResult', () => {
  it('formats action and details', () => {
    expect(formatMutationResult('Created', 'playlist xyz')).toBe('Created: playlist xyz');
  });
});
