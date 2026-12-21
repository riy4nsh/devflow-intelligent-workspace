import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErrorBoundary } from '../components/ErrorBoundary';

function BrokenChild({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error('Simulated chart crash');
  }
  return <div>Healthy content</div>;
}

describe('ErrorBoundary', () => {
  it('catches render errors and recovers when Try again is clicked', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();

    let shouldThrow = true;
    const { rerender } = render(
      <ErrorBoundary>
        <BrokenChild shouldThrow={shouldThrow} />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/something went wrong/i);
    expect(screen.getByText(/simulated chart crash/i)).toBeInTheDocument();

    shouldThrow = false;
    rerender(
      <ErrorBoundary>
        <BrokenChild shouldThrow={shouldThrow} />
      </ErrorBoundary>,
    );

    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(screen.getByText('Healthy content')).toBeInTheDocument();

    consoleSpy.mockRestore();
  });
});
