
const serviceCategories = [
  'Photography',
  'Videography',
  'Catering',
  'Decoration',
  'Entertainment',
  'Event Planning'
];

function EventServiceSelection({ selectedServices, onChange }) {
  const toggleService = (service) => {
    const isSelected = selectedServices.includes(service);

    onChange(
      isSelected
        ? selectedServices.filter((item) => item !== service)
        : [...selectedServices, service]
    );
  };

  return (
    <section className="event-builder-placeholder">
      <span className="event-builder-eyebrow">
        THE DETAILS THAT MATTER
      </span>

      <h2>Choose your services.</h2>

      <p>
        Select the services you need to bring your celebration to life.
      </p>

      <div className="event-builder-service-grid">
        {serviceCategories.map((service) => {
          const isSelected = selectedServices.includes(service);

          return (
            <button
              key={service}
              type="button"
              className={`event-builder-service-card ${
                isSelected ? 'selected' : ''
              }`}
              aria-pressed={isSelected}
              onClick={() => toggleService(service)}
            >
              <span>{service}</span>
              <span>{isSelected ? '✓' : '+'}</span>
            </button>
          );
        })}
      </div>

      <p>
        {selectedServices.length} service categories selected.
      </p>
    </section>
  );
}

export default EventServiceSelection;
