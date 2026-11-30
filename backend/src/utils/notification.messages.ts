export const notificationMessages = {
  BOOKING_REQUESTED: {
    title: "New booking request",
    message: "You have received a new booking request."
  },
  BOOKING_CONFIRMED: {
    title: "Booking confirmed",
    message: "Your booking request has been confirmed."
  },
  BOOKING_REJECTED: {
    title: "Booking rejected",
    message: "Your booking request has been rejected."
  },
  CANCELLATION_REQUESTED: {
    title: "New cancellation request",
    message: "You have received a booking cancellation request."
  },
  CANCELLATION_APPROVED: {
    title: "Cancellation approved",
    message: "Your booking cancellation has been approved."
  },
  CANCELLATION_REJECTED: {
    title: "Cancellation rejected",
    message: "Your booking cancellation request has been rejected."
  }
} as const;

export type NotificationMessageType =
  keyof typeof notificationMessages;

export function getNotificationMessage(
  type: NotificationMessageType
) {
  return notificationMessages[type];
}