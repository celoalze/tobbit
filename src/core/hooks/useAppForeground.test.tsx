import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { AppState, Platform } from 'react-native';
import { useAppForeground } from '@/core/hooks/useAppForeground';

jest.mock('react-native', () => ({
  Platform: { OS: 'ios' }, AppState: { currentState: 'active', addEventListener: jest.fn() },
}));

describe('useAppForeground', () => {
  let renderer: ReactTestRenderer;
  let active: boolean;
  const remove = jest.fn();
  let listener: () => void;
  function Probe() { active = useAppForeground(); return null; }
  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    Object.assign(Platform, { OS: 'ios' });
    Object.assign(AppState, { currentState: 'active' });
    jest.mocked(AppState.addEventListener).mockImplementation((_event, callback) => {
      listener = () => callback(AppState.currentState);
      return { remove };
    });
    remove.mockClear();
  });
  afterEach(async () => { await act(async () => renderer.unmount()); });
  it('tracks native background/resume and removes the subscription', async () => {
    await act(async () => { renderer = create(<Probe />); });
    expect(active).toBe(true);
    await act(async () => { Object.assign(AppState, { currentState: 'background' }); listener(); });
    expect(active).toBe(false);
    await act(async () => { Object.assign(AppState, { currentState: 'active' }); listener(); });
    expect(active).toBe(true);
    await act(async () => renderer.unmount());
    expect(remove).toHaveBeenCalledTimes(1);
  });
  it('starts hidden on web, observes visibility and removes its listener', async () => {
    Object.assign(Platform, { OS: 'web' });
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
    let changed: () => void = () => {};
    const browser = {
      visibilityState: 'hidden',
      addEventListener: jest.fn((_name: string, callback: () => void) => { changed = callback; }),
      removeEventListener: jest.fn(),
    };
    Object.defineProperty(globalThis, 'document', { configurable: true, value: browser });
    try {
      await act(async () => { renderer = create(<Probe />); });
      expect(active).toBe(false);
      await act(async () => { browser.visibilityState = 'visible'; changed(); });
      expect(active).toBe(true);
      await act(async () => renderer.unmount());
      expect(browser.removeEventListener).toHaveBeenCalledWith('visibilitychange', changed);
    } finally {
      if (previous) Object.defineProperty(globalThis, 'document', previous);
      else Reflect.deleteProperty(globalThis, 'document');
    }
  });

});
