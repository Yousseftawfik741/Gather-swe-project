import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import EventVenueSelection from '../components/event-builder/EventVenueSelection';
import EventServiceSelection from '../components/event-builder/EventServiceSelection';
import EventBudgetManagement from '../components/event-builder/EventBudgetManagement';
import EventGuestManagement from '../components/event-builder/EventGuestManagement';
import EventReview from '../components/event-builder/EventReview';
import EventCompletion from '../components/event-builder/EventCompletion';

import {
  VenuePackageSelection,
  ThemeSelection,
  ServicePackageSelection,
  PlanningEstimate,
  BookingRequestPanel
} from '../components/event-builder/EventPlanningOptions';

import {
  normalizePlanningOptions,
  getPlanningOptionsFields,
  getBookingSignature,
  createBookingRequestDraft
} from '../utils/eventPlanningOptions';

import {
  validateEventStep,
  validateCompleteEvent,
  hasValidationErrors
} from '../utils/eventBuilderValidation';

import {
  createEmptyEventDraft,
  hasEventDraftContent,
  formatDraftSavedTime
} from '../utils/eventDraftStorage';

import {
  EVENT_STATUSES,
  createEventRecord,
  loadEventCollection,
  getEventById,
  saveEventRecord
} from '../utils/eventCollectionStorage';

import './EventBuilder.css';
import './EventBuilderValidation.css';
import './EventBuilderDraft.css';

const steps = [
  'Event details',
  'Venue',
  'Services',
  'Budget',
  'Guests',
  'Review'
];

const occasionTypes = Object.freeze({
  wedding: 'WEDDING',
  birthday: 'BIRTHDAY',
  graduation: 'GRADUATION',
  engagement: 'ENGAGEMENT',
  anniversary: 'OTHER',
  'private-party': 'OTHER',
  corporate: 'BUSINESS',
  conference: 'CONFERENCE',
  other: 'OTHER'
});

const occasionPlaceholders = Object.freeze({
  wedding: "e.g. Sarah & Ahmed's Wedding",
  birthday: "e.g. Mariam's Birthday Party",
  graduation: 'e.g. Class of 2027 Graduation',
  engagement: "e.g. Sarah & Ahmed's Engagement",
  anniversary: 'e.g. Our 10th Anniversary',
  'private-party': 'e.g. Summer Garden Party',
  corporate: 'e.g. Annual Company Gathering',
  conference: 'e.g. Technology Conference 2027',
  other: 'e.g. My Special Celebration'
});

function createRestoreError(error) {
  return {
    success: false,
    found: false,
    error,
    draft: createEmptyEventDraft()
  };
}

function restoreRecord(record) {
  let restoredStep = record.currentStep;

  for (let step = 0; step < restoredStep; step += 1) {
    const errors = validateEventStep(step, record);

    if (hasValidationErrors(errors)) {
      restoredStep = step;
      break;
    }
  }

  return {
    success: true,
    found: true,
    draft: {
      ...record,
      currentStep: restoredStep
    }
  };
}

function normalizeOccasion(value) {
  return (
    typeof value === 'string' &&
    Object.hasOwn(occasionTypes, value)
      ? value
      : ''
  );
}

function getOccasionFromEvent(event) {
  const savedOccasion = normalizeOccasion(event.occasion);

  if (savedOccasion) {
    return savedOccasion;
  }

  const typeToOccasion = {
    WEDDING: 'wedding',
    BIRTHDAY: 'birthday',
    GRADUATION: 'graduation',
    ENGAGEMENT: 'engagement',
    BUSINESS: 'corporate',
    CORPORATE: 'corporate',
    CONFERENCE: 'conference',
    OTHER: 'other'
  };

  return typeToOccasion[event.type] || '';
}

function getEventNamePlaceholder(event) {
  const occasion = getOccasionFromEvent(event);

  return Object.hasOwn(occasionPlaceholders, occasion)
    ? occasionPlaceholders[occasion]
    : 'Enter your event name';
}

function getOccasionSelectValue(event) {
  const occasion = getOccasionFromEvent(event);

  if (occasion === 'private-party') {
    return 'PRIVATE_PARTY';
  }

  if (occasion === 'corporate') {
    return 'BUSINESS';
  }

  return occasion.toUpperCase() || event.type;
}

function getOccasionFromSelectValue(value) {
  if (value === 'PRIVATE_PARTY') {
    return 'private-party';
  }

  if (value === 'BUSINESS') {
    return 'corporate';
  }

  return value.toLowerCase();
}

function getDraftSaveMessage(
  saveStatus,
  savedAt,
  saveError,
  allowAutomaticSave
) {
  if (saveStatus === 'saved') {
    const formattedTime = formatDraftSavedTime(savedAt);

    return formattedTime
      ? `Draft saved on this device · ${formattedTime}`
      : 'Draft saved on this device.';
  }

  if (saveStatus === 'error') {
    return saveError || 'Unable to save your draft.';
  }

  if (saveStatus === 'empty') {
    return 'Enter some event information before saving.';
  }

  if (!allowAutomaticSave) {
    return 'Automatic saving is paused.';
  }

  return 'Your progress will be saved on this device.';
}

function updateEventOccasion(event, occasion) {
  const normalizedOccasion = normalizeOccasion(occasion);

  if (!normalizedOccasion) {
    return event;
  }

  return {
    ...event,
    occasion: normalizedOccasion,
    type: occasionTypes[normalizedOccasion]
  };
}

function restoreDraft(search, locationState) {
  try {
    const parameters = new URLSearchParams(search);
    const eventId = parameters.get('eventId');
    const mode = parameters.get('mode');

    if (
      parameters.getAll('eventId').length > 1 ||
      parameters.getAll('mode').length > 1 ||
      (parameters.has('eventId') && !eventId?.trim()) ||
      (mode && mode !== 'new') ||
      (mode === 'new' && eventId)
    ) {
      return createRestoreError(
        'The requested event link is invalid.'
      );
    }

    if (eventId) {
      const result = getEventById(eventId);

      if (!result.success) {
        return createRestoreError(result.error);
      }

      if (!result.found) {
        return createRestoreError(
          'The requested event could not be found.'
        );
      }

      return restoreRecord(result.event);
    }

    const selectedOccasion = normalizeOccasion(
      locationState?.occasion
    );

    if (selectedOccasion) {
      const newRecord = createEventRecord();

      return {
        success: true,
        found: false,
        draft: {
          ...newRecord,
          event: updateEventOccasion(
            newRecord.event,
            selectedOccasion
          )
        }
      };
    }

    const collection = loadEventCollection();

    if (!collection.success) {
      return createRestoreError(collection.error);
    }

    if (mode !== 'new') {
      const drafts = collection.events
        .filter(
          (record) => record.status === EVENT_STATUSES.DRAFT
        )
        .sort(
          (first, second) =>
            new Date(second.updatedAt || 0).getTime() -
            new Date(first.updatedAt || 0).getTime()
        );

      if (drafts.length > 0) {
        return restoreRecord(drafts[0]);
      }
    }

    return {
      success: true,
      found: false,
      draft: createEventRecord()
    };
  } catch {
    return createRestoreError(
      'Your event could not be initialized.'
    );
  }
}

function EventBuilderWorkspace({
  search,
  locationState,
  workspaceKey
}) {
  const navigate = useNavigate();

  const [restoredDraft] = useState(
    () => restoreDraft(search, locationState)
  );

  const [event, setEvent] = useState(
    restoredDraft.draft.event
  );

  const [venue, setVenue] = useState(
    restoredDraft.draft.venue
  );

  const [selectedServices, setSelectedServices] = useState(
    restoredDraft.draft.selectedServices
  );

  const [planningOptions, setPlanningOptions] = useState(
    () => normalizePlanningOptions(
      restoredDraft.draft.planningOptions,
      restoredDraft.draft.venue,
      restoredDraft.draft.selectedServices
    )
  );

  const [bookingRequest, setBookingRequest] = useState(
    restoredDraft.draft.bookingRequest || null
  );

  const [expenses, setExpenses] = useState(
    restoredDraft.draft.expenses
  );

  const [guests, setGuests] = useState(
    restoredDraft.draft.guests
  );

  const [currentStep, setCurrentStep] = useState(
    restoredDraft.draft.currentStep
  );

  const [highestStep, setHighestStep] = useState(
    restoredDraft.draft.highestStep
  );

  const [validationErrors, setValidationErrors] = useState({});

  const [savedAt, setSavedAt] = useState(
    restoredDraft.draft.savedAt
  );

  const [saveStatus, setSaveStatus] = useState(
    restoredDraft.success && restoredDraft.found
      ? 'saved'
      : 'idle'
  );

  const [saveError, setSaveError] = useState('');

  const restoreError = restoredDraft.success
    ? ''
    : restoredDraft.error;

  const allowAutomaticSave = restoredDraft.success;

  const [hasSavedDraft, setHasSavedDraft] = useState(
    restoredDraft.success && restoredDraft.found
  );

  const [isCompleted, setIsCompleted] = useState(
    restoredDraft.success &&
    (
      restoredDraft.draft.status === EVENT_STATUSES.PLANNED ||
      restoredDraft.draft.status === EVENT_STATUSES.COMPLETED
    )
  );

  const isPastEvent =
    restoredDraft.draft.status === EVENT_STATUSES.COMPLETED;

  const eventData = useMemo(
    () => ({
      event,
      venue,
      selectedServices,
      expenses,
      guests,

      ...getPlanningOptionsFields({
        event,
        venue,
        selectedServices,
        planningOptions,
        bookingRequest
      })
    }),
    [
      event,
      venue,
      selectedServices,
      expenses,
      guests,
      planningOptions,
      bookingRequest
    ]
  );

  const draftData = useMemo(
    () => ({
      ...eventData,
      id: restoredDraft.draft.id,
      createdAt: restoredDraft.draft.createdAt,
      status: EVENT_STATUSES.DRAFT,
      currentStep,
      highestStep
    }),
    [
      eventData,
      restoredDraft.draft.id,
      restoredDraft.draft.createdAt,
      currentStep,
      highestStep
    ]
  );

  useEffect(() => {
    if (
      !allowAutomaticSave ||
      isCompleted ||
      isPastEvent
    ) {
      return;
    }

    if (
      !hasEventDraftContent(draftData) &&
      !hasSavedDraft
    ) {
      return;
    }

    const result = saveEventRecord(draftData);

    if (result.success) {
      setSavedAt(result.savedAt);
      setSaveStatus('saved');
      setSaveError('');
      setHasSavedDraft(true);
    } else {
      setSaveStatus('error');
      setSaveError(result.error);
    }
  }, [
    draftData,
    allowAutomaticSave,
    hasSavedDraft,
    isCompleted,
    isPastEvent
  ]);

  useEffect(() => {
    if (
      !allowAutomaticSave ||
      !hasSavedDraft ||
      !draftData.id
    ) {
      return;
    }

    const parameters = new URLSearchParams({
      eventId: draftData.id
    });

    const canonicalSearch = `?${parameters.toString()}`;

    if (search !== canonicalSearch) {
      void navigate(`/event-builder${canonicalSearch}`, {
        replace: true,
        state: {
          eventBuilderWorkspaceKey: workspaceKey
        }
      });
    }
  }, [
    allowAutomaticSave,
    hasSavedDraft,
    draftData.id,
    search,
    navigate,
    workspaceKey
  ]);

  const handleSaveDraft = () => {
    if (!allowAutomaticSave || isPastEvent) {
      setSaveStatus('error');
      setSaveError(
        restoreError || 'This event cannot be edited.'
      );
      return false;
    }

    if (
      !hasEventDraftContent(draftData) &&
      !hasSavedDraft
    ) {
      setSaveStatus('empty');
      setSaveError('');
      return false;
    }

    const result = saveEventRecord(draftData);

    if (result.success) {
      setSavedAt(result.savedAt);
      setSaveStatus('saved');
      setSaveError('');
      setHasSavedDraft(true);
      return true;
    }

    setSaveStatus('error');
    setSaveError(result.error);

    return false;
  };

  const updateEvent = (field, value) => {
    setBookingRequest(null);

    setEvent((previous) => ({
      ...previous,
      [field]: value
    }));

    setValidationErrors((previous) => {
      const updated = { ...previous };

      delete updated[field];

      return updated;
    });
  };

  const updateVenue = (value) => {
    setVenue(value);

    setPlanningOptions((previous) =>
      normalizePlanningOptions(
        previous,
        value,
        selectedServices
      )
    );

    setBookingRequest(null);
    setValidationErrors({});
  };

  const updateServices = (value) => {
    setSelectedServices(value);

    setPlanningOptions((previous) =>
      normalizePlanningOptions(
        previous,
        venue,
        value
      )
    );

    setBookingRequest(null);
    setValidationErrors({});
  };

  const updatePlanningOptions = (value) => {
    setPlanningOptions(
      normalizePlanningOptions(
        value,
        venue,
        selectedServices
      )
    );

    setBookingRequest(null);
  };

  const updateExpenses = (value) => {
    setExpenses(value);
    setValidationErrors({});
  };

  const updateGuests = (value) => {
    setGuests(value);
    setValidationErrors({});
  };

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  };

  const goToStep = (step) => {
    if (
      !Number.isInteger(step) ||
      step < 0 ||
      step >= steps.length
    ) {
      return;
    }

    setCurrentStep(step);

    setHighestStep((previous) =>
      Math.max(previous, step)
    );

    setValidationErrors({});
    scrollToTop();
  };

  const navigateToStep = (targetStep) => {
    if (
      !Number.isInteger(targetStep) ||
      targetStep < 0 ||
      targetStep >= steps.length
    ) {
      return;
    }

    if (targetStep <= currentStep) {
      goToStep(targetStep);
      return;
    }

    for (let step = 0; step < targetStep; step += 1) {
      const errors = validateEventStep(step, eventData);

      if (hasValidationErrors(errors)) {
        setCurrentStep(step);
        setValidationErrors(errors);
        scrollToTop();
        return;
      }
    }

    goToStep(targetStep);
  };

  const nextStep = () => {
    navigateToStep(
      Math.min(currentStep + 1, steps.length - 1)
    );
  };

  const previousStep = () => {
    goToStep(
      Math.max(currentStep - 1, 0)
    );
  };

  const editStep = (step) => {
    if (step >= 0 && step < steps.length - 1) {
      goToStep(step);
    }
  };

  const handleSaveBookingRequest = () => {
    if (
      !allowAutomaticSave ||
      isPastEvent ||
      isCompleted
    ) {
      return;
    }

    const errors = validateCompleteEvent(eventData);

    if (hasValidationErrors(errors)) {
      const invalidStep = Number(
        Object.keys(errors)[0]
      );

      setCurrentStep(invalidStep);
      setValidationErrors(errors[invalidStep]);
      scrollToTop();
      return;
    }

    const request = createBookingRequestDraft(eventData);

    if (!request) {
      return;
    }

    const result = saveEventRecord({
      ...draftData,
      bookingRequest: request
    });

    if (!result.success) {
      setSaveStatus('error');
      setSaveError(result.error);
      return;
    }

    setBookingRequest(result.event.bookingRequest);
    setSavedAt(result.savedAt);
    setSaveStatus('saved');
    setSaveError('');
    setHasSavedDraft(true);
  };

  const handleCompleteEvent = () => {
    if (!allowAutomaticSave || isPastEvent) {
      return;
    }

    const errors = validateCompleteEvent(eventData);

    if (hasValidationErrors(errors)) {
      const firstInvalidStep = Number(
        Object.keys(errors)[0]
      );

      setCurrentStep(firstInvalidStep);
      setValidationErrors(errors[firstInvalidStep]);
      scrollToTop();
      return;
    }

    const result = saveEventRecord({
      ...draftData,
      status: EVENT_STATUSES.PLANNED,
      currentStep: steps.length - 1,
      highestStep: steps.length - 1
    });

    if (!result.success) {
      setSaveStatus('error');
      setSaveError(result.error);
      return;
    }

    setSavedAt(result.savedAt);
    setSaveStatus('saved');
    setSaveError('');
    setHasSavedDraft(true);
    setValidationErrors({});
    setCurrentStep(steps.length - 1);
    setHighestStep(steps.length - 1);
    setIsCompleted(true);
    scrollToTop();
  };

  const handleEditCompletedEvent = () => {
    if (isPastEvent) {
      return;
    }

    setIsCompleted(false);
    setCurrentStep(steps.length - 1);
    setValidationErrors({});
    scrollToTop();
  };

  const progress = isCompleted
    ? 100
    : Math.round(
        ((currentStep + 1) / steps.length) * 100
      );

  const isStepCompleted = (step) =>
    isCompleted ||
    (
      step < highestStep &&
      step !== currentStep &&
      !hasValidationErrors(
        validateEventStep(step, eventData)
      )
    );

  const renderFieldError = (field) => {
    if (!validationErrors[field]) {
      return null;
    }

    return (
      <span
        id={`event-error-${field}`}
        className="event-builder-field-error"
      >
        {validationErrors[field]}
      </span>
    );
  };

  const getFieldAccessibility = (field) => ({
    'aria-invalid': Boolean(validationErrors[field]),
    'aria-describedby': validationErrors[field]
      ? `event-error-${field}`
      : undefined
  });

  return (
    <div className="event-builder-page">
      <Navbar />

      <main className="event-builder-container">
        <header className="event-builder-header">
          <Link
            to="/my-events"
            className="event-builder-back"
          >
            ← Back to My Events
          </Link>

          <span className="event-builder-eyebrow">
            YOUR CELEBRATION, YOUR WAY
          </span>

          <h1>Let's create something beautiful.</h1>

          <p>
            Bring every detail of your celebration together
            in one thoughtfully designed space.
          </p>
        </header>

        <div
          className="event-builder-draft-notice"
          role="note"
          aria-label="Demo privacy notice"
        >
          <strong>Demonstration only.</strong>

          <p>
            Event plans and guest information are saved in
            this browser's local storage and are not protected
            by individual user accounts. Anyone using the same
            browser profile may be able to access this information.
            Please use fictional event details and guest information.
            Do not enter real names, email addresses, private
            addresses or other sensitive personal information.
          </p>
        </div>

        {restoreError ? (
          <section className="event-builder-content">
            <div
              className="event-builder-draft-notice"
              role="alert"
            >
              {restoreError}
            </div>

            <div className="event-builder-navigation">
              <Link
                to="/my-events"
                className="event-builder-secondary"
              >
                Back to My Events
              </Link>

              <button
                type="button"
                className="event-builder-primary"
                onClick={() => window.location.reload()}
              >
                Try again
              </button>
            </div>
          </section>
        ) : (
          <section className="event-builder-workspace">
            <aside className="event-builder-sidebar">
              <span className="event-builder-sidebar-title">
                YOUR EVENT PLAN
              </span>

              <div className="event-builder-steps">
                {steps.map((step, index) => (
                  <button
                    type="button"
                    key={step}
                    className={[
                      'event-builder-step',
                      !isCompleted && currentStep === index
                        ? 'active'
                        : '',
                      isStepCompleted(index)
                        ? 'completed'
                        : ''
                    ].filter(Boolean).join(' ')}
                    onClick={() => {
                      if (
                        !isCompleted &&
                        index <= highestStep
                      ) {
                        navigateToStep(index);
                      }
                    }}
                    disabled={
                      isCompleted ||
                      index > highestStep
                    }
                    aria-current={
                      !isCompleted && currentStep === index
                        ? 'step'
                        : undefined
                    }
                  >
                    <span className="event-builder-step-number">
                      {isStepCompleted(index)
                        ? '✓'
                        : index + 1}
                    </span>

                    <span>{step}</span>
                  </button>
                ))}
              </div>
            </aside>

            <section className="event-builder-content">
              <div className="event-builder-progress">
                <span>
                  {isCompleted
                    ? 'EVENT PLAN COMPLETED'
                    : `STEP ${currentStep + 1} OF ${steps.length}`}
                </span>

                <span>{progress}%</span>
              </div>

              <div className="event-builder-progress-track">
                <div
                  className="event-builder-progress-fill"
                  style={{ width: `${progress}%` }}
                />
              </div>

              {!isCompleted && (
                <>
                  <div className="event-builder-draft-toolbar">
                    <output
                      className={[
                        'event-builder-draft-status',
                        `event-builder-draft-status-${saveStatus}`
                      ].join(' ')}
                      aria-live="polite"
                    >
                      {saveStatus === 'saved' && (
                        <span
                          className="event-builder-draft-status-icon"
                          aria-hidden="true"
                        >
                          ✓
                        </span>
                      )}

                      <span>
                        {getDraftSaveMessage(
                          saveStatus,
                          savedAt,
                          saveError,
                          allowAutomaticSave
                        )}
                      </span>
                    </output>

                    <button
                      type="button"
                      className="event-builder-draft-button"
                      onClick={handleSaveDraft}
                    >
                      Save Draft
                    </button>
                  </div>

                  {restoredDraft.success &&
                    restoredDraft.found && (
                      <div className="event-builder-draft-restored">
                        Your saved event plan has been restored.
                      </div>
                    )}

                  {hasValidationErrors(validationErrors) && (
                    <div
                      className="event-builder-validation-summary"
                      role="alert"
                    >
                      <strong>
                        Please review your information.
                      </strong>

                      <ul>
                        {Object.entries(validationErrors).map(
                          ([field, message]) => (
                            <li key={field}>
                              {message}
                            </li>
                          )
                        )}
                      </ul>
                    </div>
                  )}

                  {currentStep === 0 && (
                    <section className="event-builder-form-section">
                      <span className="event-builder-eyebrow">
                        THE BEGINNING
                      </span>

                      <h2>Tell us about your event.</h2>

                      <p>
                        Start with the essentials. You can refine
                        the details as your plans come together.
                      </p>

                      <div className="event-builder-fields">
                        <div className="event-builder-field">
                          <label htmlFor="event-title">
                            Event name *
                          </label>

                          <input
                            id="event-title"
                            type="text"
                            value={event.title}
                            onChange={(e) =>
                              updateEvent('title', e.target.value)
                            }
                            placeholder={getEventNamePlaceholder(event)}
                            required
                            {...getFieldAccessibility('title')}
                          />

                          {renderFieldError('title')}
                        </div>

                        <div className="event-builder-field">
                          <label htmlFor="event-type">
                            Event occasion *
                          </label>

                          <select
                            id="event-type"
                            value={getOccasionSelectValue(event)}
                            onChange={(e) => {
                              const selectedOccasion =
                                getOccasionFromSelectValue(e.target.value);

                              if (occasionTypes[selectedOccasion]) {
                                setBookingRequest(null);

                                setEvent((previous) =>
                                  updateEventOccasion(
                                    previous,
                                    selectedOccasion
                                  )
                                );

                                setValidationErrors((previous) => {
                                  const updated = { ...previous };
                                  delete updated.type;
                                  return updated;
                                });
                              }
                            }}
                            required
                            {...getFieldAccessibility('type')}
                          >
                            <option value="">
                              Select an occasion
                            </option>

                            <option value="WEDDING">Wedding</option>
                            <option value="BIRTHDAY">Birthday</option>
                            <option value="GRADUATION">Graduation</option>
                            <option value="ENGAGEMENT">Engagement</option>
                            <option value="ANNIVERSARY">Anniversary</option>
                            <option value="PRIVATE_PARTY">Private Party</option>
                            <option value="BUSINESS">Corporate Event</option>
                            <option value="CONFERENCE">Conference</option>
                            <option value="OTHER">Other Celebration</option>
                          </select>

                          {renderFieldError('type')}
                        </div>

                        <div className="event-builder-field-row">
                          <div className="event-builder-field">
                            <label htmlFor="event-start-date">
                              Start date *
                            </label>

                            <input
                              id="event-start-date"
                              type="datetime-local"
                              value={event.startDate}
                              onChange={(e) =>
                                updateEvent('startDate', e.target.value)
                              }
                              required
                              {...getFieldAccessibility('startDate')}
                            />

                            {renderFieldError('startDate')}
                          </div>

                          <div className="event-builder-field">
                            <label htmlFor="event-end-date">
                              End date *
                            </label>

                            <input
                              id="event-end-date"
                              type="datetime-local"
                              value={event.endDate}
                              min={event.startDate || undefined}
                              onChange={(e) =>
                                updateEvent('endDate', e.target.value)
                              }
                              required
                              {...getFieldAccessibility('endDate')}
                            />

                            {renderFieldError('endDate')}
                          </div>
                        </div>

                        <div className="event-builder-field">
                          <label htmlFor="event-city">
                            Event city *
                          </label>

                          <input
                            id="event-city"
                            type="text"
                            value={event.city}
                            onChange={(e) =>
                              updateEvent('city', e.target.value)
                            }
                            placeholder="e.g. Cairo"
                            required
                            {...getFieldAccessibility('city')}
                          />

                          {renderFieldError('city')}
                        </div>

                        <div className="event-builder-field">
                          <label htmlFor="event-address">
                            Event address
                          </label>

                          <input
                            id="event-address"
                            type="text"
                            value={event.address}
                            onChange={(e) =>
                              updateEvent('address', e.target.value)
                            }
                            placeholder="Enter the event address"
                          />
                        </div>

                        <div className="event-builder-field">
                          <label htmlFor="event-description">
                            Tell us more about your celebration
                          </label>

                          <textarea
                            id="event-description"
                            value={event.description}
                            onChange={(e) =>
                              updateEvent('description', e.target.value)
                            }
                            placeholder="Describe your vision..."
                            rows={4}
                          />
                        </div>

                        <div className="event-builder-field">
                          <label htmlFor="event-guest-count">
                            Expected number of guests
                          </label>

                          <input
                            id="event-guest-count"
                            type="number"
                            min="0"
                            max="2147483647"
                            step="1"
                            value={event.guestCount}
                            onChange={(e) =>
                              updateEvent('guestCount', e.target.value)
                            }
                            placeholder="e.g. 150"
                            {...getFieldAccessibility('guestCount')}
                          />

                          {renderFieldError('guestCount')}
                        </div>

                        <div className="event-builder-field">
                          <label htmlFor="event-budget">
                            Planned budget (EGP)
                          </label>

                          <input
                            id="event-budget"
                            type="number"
                            min="0"
                            max="9999999999.99"
                            step="0.01"
                            value={event.plannedBudget}
                            onChange={(e) =>
                              updateEvent('plannedBudget', e.target.value)
                            }
                            placeholder="Enter your estimated budget"
                            {...getFieldAccessibility('plannedBudget')}
                          />

                          {renderFieldError('plannedBudget')}
                        </div>
                      </div>

                      <p className="event-builder-required-note">
                        Fields marked with * are required.
                      </p>
                    </section>
                  )}

                  {currentStep === 1 && (
                    <>
                      <EventVenueSelection
                        venue={venue}
                        onChange={updateVenue}
                      />

                      <VenuePackageSelection
                        venue={venue}
                        options={planningOptions}
                        onChange={updatePlanningOptions}
                      />

                      <PlanningEstimate record={eventData} />
                    </>
                  )}

                  {currentStep === 2 && (
                    <>
                      <EventServiceSelection
                        selectedServices={selectedServices}
                        onChange={updateServices}
                      />

                      <ThemeSelection
                        options={planningOptions}
                        onChange={updatePlanningOptions}
                      />

                      <ServicePackageSelection
                        event={event}
                        services={selectedServices}
                        options={planningOptions}
                        onChange={updatePlanningOptions}
                      />

                      <PlanningEstimate record={eventData} />
                    </>
                  )}

                  {currentStep === 3 && (
                    <>
                      <EventBudgetManagement
                        plannedBudget={event.plannedBudget}
                        expenses={expenses}
                        onBudgetChange={(value) =>
                          updateEvent('plannedBudget', value)
                        }
                        onExpensesChange={updateExpenses}
                      />

                      <PlanningEstimate record={eventData} />
                    </>
                  )}

                  {currentStep === 4 && (
                    <EventGuestManagement
                      guestCount={event.guestCount}
                      guests={guests}
                      onGuestCountChange={(value) =>
                        updateEvent('guestCount', value)
                      }
                      onGuestsChange={updateGuests}
                    />
                  )}

                  {currentStep === 5 && (
                    <>
                      <EventReview
                        event={event}
                        venue={venue}
                        selectedServices={selectedServices}
                        expenses={expenses}
                        guests={guests}
                        onEdit={editStep}
                      />

                      <PlanningEstimate
                        record={eventData}
                        showSelections
                      />

                      <BookingRequestPanel
                        key={getBookingSignature(eventData)}
                        record={eventData}
                        onSave={handleSaveBookingRequest}
                      />
                    </>
                  )}

                  <div className="event-builder-navigation">
                    <button
                      type="button"
                      className="event-builder-secondary"
                      onClick={previousStep}
                      disabled={currentStep === 0}
                    >
                      Previous
                    </button>

                    {currentStep < steps.length - 1 ? (
                      <button
                        type="button"
                        className="event-builder-primary"
                        onClick={nextStep}
                      >
                        Continue →
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="event-builder-primary"
                        onClick={handleCompleteEvent}
                      >
                        Complete Event →
                      </button>
                    )}
                  </div>
                </>
              )}

              {isCompleted && (
                <>
                  <EventCompletion
                    event={event}
                    venue={venue}
                    selectedServices={selectedServices}
                    expenses={expenses}
                    guests={guests}
                    onEdit={handleEditCompletedEvent}
                    isDraftSaved={saveStatus === 'saved'}
                    isPastEvent={isPastEvent}
                  />

                  <PlanningEstimate
                    record={eventData}
                    showSelections
                  />

                  <BookingRequestPanel
                    record={eventData}
                    readOnly
                  />
                </>
              )}
            </section>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}

function EventBuilder() {
  const location = useLocation();

  const workspaceKey =
    location.state?.eventBuilderWorkspaceKey ||
    location.key;

  return (
    <EventBuilderWorkspace
      key={workspaceKey}
      workspaceKey={workspaceKey}
      search={location.search}
      locationState={location.state}
    />
  );
}

export default EventBuilder;