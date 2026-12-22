import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import AndroidAppCard from './AndroidAppCard';

describe('AndroidAppCard', () => {
  it('links to the APK served by this site', () => {
    render(<AndroidAppCard />);
    const link = screen.getByRole('link', { name: 'Download Android app' });
    expect(link).toHaveAttribute('href', '/downloads/capistat.apk');
    expect(link).toHaveAttribute('download');
  });
});
