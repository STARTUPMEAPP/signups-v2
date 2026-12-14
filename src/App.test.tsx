import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App.tsx';

describe('App', () => {
  it('shows the course footer', () => {
    render(<App />);
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Made in the vibecoding course');
  });
});
