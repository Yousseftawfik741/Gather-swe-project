
const steps = [
  'Event details',
  'Venue',
  'Services',
  'Budget',
  'Guests',
  'Review'
];

function EventProgress({ currentStep, onStepChange }) {
  return (
    <div className="event-builder-steps">
      {steps.map((step, index) => (
        <button
          type="button"
          key={step}
          className={[
            'event-builder-step',
            currentStep === index ? 'active' : '',
            currentStep > index ? 'completed' : ''
          ].filter(Boolean).join(' ')}
          onClick={() => {
            if (index <= currentStep) {
              onStepChange(index);
            }
          }}
          disabled={index > currentStep}
        >
          <span className="event-builder-step-number">
            {currentStep > index ? '✓' : index + 1}
          </span>
          <span>{step}</span>
        </button>
      ))}
    </div>
  );
}

export default EventProgress;
