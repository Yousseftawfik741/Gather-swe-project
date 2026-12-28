# Class diagrams

The database has 36 models. These diagrams show the main attributes and relations; the complete definition is in `backend/prisma/schema.prisma`.

## Accounts and marketplace

```mermaid
classDiagram
  class User {
    +UUID id
    +String firstName
    +String lastName
    +String email
    -String passwordHash
    +UserRole role
    +Boolean isActive
  }
  class Provider {
    +UUID id
    +String businessName
    +ProviderStatus status
    +String rejectionReason
  }
  class Venue {
    +UUID id
    +String name
    +VenueType type
    +String city
    +Int capacity
    +Decimal price
    +ListingApprovalStatus approvalStatus
  }
  class VenueImage {
    +String url
    +Boolean isPrimary
  }
  class VenuePackage {
    +String name
    +Decimal price
    +ListingApprovalStatus approvalStatus
  }
  class VenuePackageService
  class Service {
    +UUID id
    +String name
    +ServiceCategory category
    +Decimal price
    +ListingApprovalStatus approvalStatus
  }
  class ServicePackage {
    +String name
    +Decimal price
    +Int durationMinutes
  }
  class Favorite
  class VenueAvailability {
    +Int dayOfWeek
    +Int startMinute
    +Int endMinute
  }
  class VenueAvailabilityException {
    +DateTime startAt
    +DateTime endAt
    +Boolean isAvailable
  }
  class ServiceAvailability {
    +Int dayOfWeek
    +Int startMinute
    +Int endMinute
  }
  class ServiceAvailabilityException {
    +DateTime startAt
    +DateTime endAt
    +Boolean isAvailable
  }
  User "1" -- "0..1" Provider : owns
  Provider "1" -- "0..*" Venue : publishes
  Provider "1" -- "0..*" Service : publishes
  Venue "1" *-- "0..*" VenueImage
  Venue "1" *-- "0..*" VenuePackage
  Venue "1" *-- "0..*" VenueAvailability
  Venue "1" *-- "0..*" VenueAvailabilityException
  Service "1" *-- "0..*" ServicePackage
  Service "1" *-- "0..*" ServiceAvailability
  Service "1" *-- "0..*" ServiceAvailabilityException
  VenuePackage "1" *-- "0..*" VenuePackageService
  ServicePackage "1" -- "0..*" VenuePackageService : included as
  User "1" -- "0..*" Favorite
  Favorite "0..*" -- "0..1" Venue
  Favorite "0..*" -- "0..1" Service
```

## Events, bookings and payments

```mermaid
classDiagram
  class User {
    +UUID id
    +UserRole role
  }
  class EventDraft {
    +UUID id
    +String title
    +EventType type
    +DateTime completedAt
  }
  class Event {
    +UUID id
    +String title
    +EventType type
    +DateTime startDate
    +EventStatus status
    +Decimal plannedBudget
    +Json seatingPlan
  }
  class EventSelection {
    +Decimal estimatedPrice
    +DateTime scheduledAt
    +EventSelectionStatus status
  }
  class Booking {
    +UUID id
    +BookingStatus status
    +Decimal totalPrice
    +DateTime scheduledAt
  }
  class Venue
  class VenuePackage
  class ServicePackage
  class BookingIncludedService {
    +String serviceName
    +DateTime startAt
    +DateTime endAt
  }
  class Payment {
    +PaymentType type
    +PaymentStatus status
    +Decimal amount
    +DateTime paidAt
  }
  class BookingCancellation {
    +CancellationStatus status
    +String reason
  }
  class Notification {
    +NotificationType type
    +String message
    +Boolean isRead
  }
  class Review {
    +Int rating
    +String comment
  }
  class ReviewReport {
    +String reason
    +String status
  }
  User "1" -- "0..*" EventDraft : owns
  User "1" -- "0..*" Event : owns
  EventDraft "0..1" -- "0..1" Event : becomes
  Event "0..1" -- "0..*" EventSelection
  EventDraft "0..1" -- "0..*" EventSelection
  EventSelection "0..1" -- "0..1" Booking : submitted as
  Event "1" -- "0..*" Booking
  Booking "0..*" -- "0..1" Venue
  Booking "0..*" -- "0..1" VenuePackage
  Booking "0..*" -- "0..1" ServicePackage
  Booking "1" *-- "0..*" BookingIncludedService
  Booking "1" -- "0..*" Payment
  Booking "1" -- "0..*" BookingCancellation
  Booking "0..1" -- "0..*" Notification
  User "1" -- "0..*" Notification : receives
  Booking "1" -- "0..1" Review
  Review "1" -- "0..*" ReviewReport
```

Each booking is for either a venue, with or without a venue package, or a service package.

## Budget, guests and planning

```mermaid
classDiagram
  class Event {
    +UUID id
    +Decimal plannedBudget
  }
  class Expense {
    +String category
    +Decimal amount
    +ExpenseStatus status
  }
  class ExpensePayment {
    +Decimal amount
    +DateTime paidAt
  }
  class ExpenseRefund {
    +Decimal amount
    +ExpenseRefundStatus status
  }
  class ExpensePaymentAdjustment {
    +Decimal amountDelta
    +String reason
  }
  class EventPlanningDetails {
    +UUID id
  }
  class GuestGroup {
    +String name
  }
  class EventGuest {
    +String name
    +GuestRsvpStatus rsvpStatus
    -String qrTokenHash
  }
  class GuestInvitation {
    -String tokenHash
    +InvitationStatus status
    +DateTime expiresAt
  }
  class GuestCheckIn {
    +DateTime checkedInAt
  }
  class EventChecklistTask {
    +String title
    +DateTime dueAt
    +DateTime completedAt
  }
  Event "1" -- "0..*" Expense
  Expense "1" -- "0..*" ExpensePayment
  ExpensePayment "1" -- "0..*" ExpenseRefund
  ExpensePayment "1" -- "0..*" ExpensePaymentAdjustment
  Event "0..1" -- "0..1" EventPlanningDetails
  EventPlanningDetails "1" *-- "0..*" GuestGroup
  EventPlanningDetails "1" *-- "0..*" EventGuest
  EventPlanningDetails "1" *-- "0..*" EventChecklistTask
  GuestGroup "0..1" -- "0..*" EventGuest
  EventGuest "1" -- "0..*" GuestInvitation
  EventGuest "1" -- "0..1" GuestCheckIn
```

`EventMember`, `EventInvitationHistory` and `EventChangeRequest` complete the 36 models. They are in the database but no feature uses them yet.
