import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Avatar } from '../components/Avatar';

describe('Avatar component', () => {
  it('renders unique 3D illustrated avatar assets for all 5 workspace accounts with accessible alt text', () => {
    const accounts = [
      { name: 'Chandrama Yadav', email: 'superadmin@devflow.app', avatarId: 'chandrama' },
      { name: 'Anish', email: 'anish@devflow.app', avatarId: 'anish' },
      { name: 'Anshu', email: 'anshu@devflow.app', avatarId: 'anshu' },
      { name: 'Suraj', email: 'suraj@devflow.app', avatarId: 'suraj' },
      { name: 'Riyansh', email: 'riyansh@devflow.app', avatarId: 'riyansh' },
    ];

    const seenSrcs = new Set<string>();
    for (const acc of accounts) {
      const { unmount } = render(
        <Avatar name={acc.name} email={acc.email} avatarId={acc.avatarId} size="sm" />,
      );
      const img = screen.getByRole('img', { name: `${acc.name} profile avatar` });
      const src = img.getAttribute('src') ?? '';
      expect(src).toBe(`/avatars/${acc.avatarId}.png`);
      seenSrcs.add(src);
      unmount();
    }

    expect(seenSrcs.size).toBe(5);
  });

  it('deterministically resolves a non-initial avatar from email and falls back cleanly on error', () => {
    render(<Avatar name="Vikram Verma" email="vikram@example.com" size="md" />);
    const img = screen.getByRole('img', { name: 'Vikram Verma profile avatar' });
    expect(img.getAttribute('src')).toMatch(/^\/avatars\/.+\.png$/);

    // First error switches to default illustrated avatar
    fireEvent.error(img);
    expect(img.getAttribute('src')).toBe('/avatars/member-2.png');

    // Second error falls back to icon silhouette (never single-letter initials)
    fireEvent.error(img);
    expect(screen.queryByText('VV')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Vikram Verma profile avatar')).toBeInTheDocument();
  });
});
