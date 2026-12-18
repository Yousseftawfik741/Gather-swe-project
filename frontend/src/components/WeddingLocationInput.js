function WeddingLocationInput({
  value,
  onChange,
  locations = [],
  maxLength,
  error
}) {
  return (
    <>
      <input
        id="wedding-search-location"
        type="text"
        list="wedding-location-options"
        value={value}
        maxLength={maxLength}
        placeholder="Choose or type a location"
        autoComplete="off"
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={
          error ? 'wedding-location-error' : undefined
        }
      />

      <datalist id="wedding-location-options">
        {locations.map((location) => (
          <option key={location} value={location} />
        ))}
      </datalist>
    </>
  );
}

export default WeddingLocationInput;