import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import SignVisual from './SignVisual';

afterEach(cleanup);
const picture = 'data/images/extracted/grade10/test172/img-001.png';

it('shows the picture of the paper, not the text that stands in for it', () => {
  render(<SignVisual sign="(Biển báo - xem hình)" image={picture} />);
  expect(screen.getByRole('img')).toHaveAttribute('src', '/' + picture);
  expect(screen.queryByText(/xem hình/)).not.toBeInTheDocument();
});
it('falls back to the text when the picture cannot load', () => {
  render(<SignVisual sign="Offer ends at 6 p.m." image={picture} />);
  fireEvent.error(screen.getByRole('img'));
  expect(screen.getByText('Offer ends at 6 p.m.')).toBeInTheDocument();
});
it('says so when there is no text either', () => {
  render(<SignVisual sign="" image={picture} />);
  fireEvent.error(screen.getByRole('img'));
  expect(screen.getByRole('alert')).toHaveTextContent('Chưa tải được hình của câu này.');
});
