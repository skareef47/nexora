import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ResourcesGrid from './components/ResourcesGrid';

describe('ResourcesGrid — verified help directory', () => {
  it('renders verified numbers with tel: links', () => {
    render(<ResourcesGrid />);
    const link = screen.getByRole('link', { name: /Call National Emergency Number on 112/i });
    expect(link).toHaveAttribute('href', 'tel:112');
    expect(screen.getByText(/Ambulance Service/)).toBeTruthy();
  });

  it('filters by type (Helpline) and searches by keyword', async () => {
    render(<ResourcesGrid />);
    await userEvent.click(screen.getByRole('button', { name: 'Helpline' }));
    expect(screen.getByText(/Childline India/)).toBeTruthy();
    expect(screen.queryByText(/Fire Services/)).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'All' }));
    await userEvent.type(screen.getByLabelText(/Search services/i), 'ambulance');
    expect(screen.getByText(/Ambulance Service/)).toBeTruthy();
    expect(screen.queryByText(/Childline India/)).toBeNull();
  });

  it('shows an empty state when nothing matches', async () => {
    render(<ResourcesGrid />);
    await userEvent.type(screen.getByLabelText(/Search services/i), 'zzzznope');
    expect(screen.getByText(/No service matches that search/i)).toBeTruthy();
  });

  it('every call link dials a verified number', () => {
    render(<ResourcesGrid />);
    const allowed = new Set(['112', '100', '101', '108', '1078', '181', '1098', '14567', '18001801104', '1033', '01123711551', '08322428802']);
    for (const link of screen.getAllByRole('link', { name: /^Call .* on / })) {
      const href = link.getAttribute('href') ?? '';
      expect(href.startsWith('tel:')).toBe(true);
      expect(allowed.has(href.slice(4).replace(/\D/g, ''))).toBe(true);
    }
    expect(vi.fn).toBeTruthy();
  });
});
