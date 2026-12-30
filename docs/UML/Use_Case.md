# Use case diagrams

Requirement numbers refer to the [SRS](../SRS.md). Only features that users can reach in the live website are shown. A dotted arrow means the first use case always includes the second.

## Visitor

```mermaid
flowchart LR
  A["👤 Visitor"]
  subgraph Gather
    direction LR
    U1(["Browse venues and services"])
    U2(["Register as a customer"])
    U3(["Apply as a provider"])
    U4(["Sign in"])
  end
  A --- U1
  A --- U2
  A --- U3
  A --- U4
```

## Customer

```mermaid
flowchart LR
  A["👤 Customer"]
  subgraph Gather
    direction LR
    U1(["Save favorites"])
    U2(["Plan an event in six steps"])
    U3(["Request a booking"])
    U4(["Request a cancellation"])
    U5(["Pay deposit or full price"])
    U6(["Manage budget and expenses"])
    U7(["Manage guests, checklist and seating"])
    U8(["Issue invitations and check in guests"])
    U9(["Review a completed booking"])
    U10(["Read notifications"])
    U11(["View my account"])
    U12(["Report a review"])
  end
  A --- U1
  A --- U2
  A --- U3
  A --- U4
  A --- U5
  A --- U6
  A --- U7
  A --- U8
  A --- U9
  A --- U10
  A --- U11
  A --- U12
  C(["Check availability"])
  S(["Verify payment signature"])
  P["💳 Paymob"]
  U3 -. include .-> C
  U5 -. include .-> S
  S --- P
```

## Guest

```mermaid
flowchart LR
  A["👤 Guest"]
  subgraph Gather
    direction LR
    U1(["View an invitation by private link"])
    U2(["Accept or decline"])
  end
  A --- U1
  A --- U2
```

## Provider

```mermaid
flowchart LR
  A["👤 Provider"]
  subgraph Gather
    direction LR
    U1(["Manage business profile"])
    U2(["Manage venues, services and packages"])
    U3(["Set weekly availability and exceptions"])
    U4(["Accept or reject bookings"])
    U5(["Answer cancellation requests"])
    U6(["Mark past bookings as completed"])
    U7(["Read notifications"])
  end
  A --- U1
  A --- U2
  A --- U3
  A --- U4
  A --- U5
  A --- U6
  A --- U7
```

## Administrator

```mermaid
flowchart LR
  A["👤 Administrator"]
  subgraph Gather
    direction LR
    U1(["Approve, reject or suspend providers"])
    U2(["Approve or reject listings and packages"])
    U3(["Activate or deactivate accounts"])
    U4(["Oversee bookings"])
    U5(["Handle reported reviews"])
    U6(["Read notifications"])
  end
  A --- U1
  A --- U2
  A --- U3
  A --- U4
  A --- U5
  A --- U6
```

| Actor | Requirements |
|---|---|
| Visitor | FR-01, FR-02, FR-06 to FR-11, FR-14 |
| Customer | FR-05, FR-12, FR-13, FR-20 (report a review), FR-22 to FR-28, FR-30, FR-33 to FR-50 |
| Guest | FR-45 |
| Provider | FR-13 to FR-19, FR-31, FR-33, FR-50 |
| Administrator | FR-14, FR-20, FR-50 |
