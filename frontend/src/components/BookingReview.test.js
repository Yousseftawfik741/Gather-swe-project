import { fireEvent, render, screen } from '@testing-library/react';
import BookingReview from './BookingReview';
import { submitBookingReview } from '../services/customerReviewService';

jest.mock('../services/customerReviewService', () => ({
  submitBookingReview: jest.fn()
}));

beforeEach(() => jest.resetAllMocks());

function fillAndSend() {
  fireEvent.change(screen.getByLabelText('Rating'), { target: { value: '5' } });
  fireEvent.change(screen.getByLabelText('Comment (optional)'), {
    target: { value: 'Great day' }
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send review' }));
}

test('sends a review and shows it', async () => {
  submitBookingReview.mockResolvedValue({ id: 'r1', rating: 5, comment: 'Great day' });
  render(<BookingReview booking={{ id: 'b1' }} />);

  fillAndSend();

  expect(await screen.findByRole('heading', { name: 'Your review' })).toBeInTheDocument();
  expect(screen.getByText('Great day')).toBeInTheDocument();
  expect(submitBookingReview).toHaveBeenCalledWith('b1', 5, 'Great day');
});

test('keeps the form and shows the reason when sending fails', async () => {
  submitBookingReview.mockRejectedValue(new Error('This booking already has a review.'));
  render(<BookingReview booking={{ id: 'b1' }} />);

  fillAndSend();

  expect(await screen.findByRole('alert')).toHaveTextContent('already has a review');
  expect(screen.getByLabelText('Comment (optional)')).toHaveValue('Great day');
});

test('shows an existing review instead of the form', () => {
  render(<BookingReview booking={{ id: 'b1', review: { rating: 4, comment: '' } }} />);

  expect(screen.getByText('4 / 5')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Send review' })).not.toBeInTheDocument();
});
