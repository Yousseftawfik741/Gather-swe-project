import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import VenueDetails from './VenueDetails';

const dialogPrototype = HTMLDialogElement.prototype;

const originalShowModal = Object.getOwnPropertyDescriptor(
  dialogPrototype,
  'showModal'
);

const originalClose = Object.getOwnPropertyDescriptor(
  dialogPrototype,
  'close'
);

beforeAll(() => {
  Object.defineProperty(dialogPrototype, 'showModal', {
    configurable: true,
    value: function () {
      this.setAttribute('open', '');
    }
  });

  Object.defineProperty(dialogPrototype, 'close', {
    configurable: true,
    value: function () {
      this.removeAttribute('open');
    }
  });
});

afterAll(() => {
  if (originalShowModal) {
    Object.defineProperty(
      dialogPrototype,
      'showModal',
      originalShowModal
    );
  } else {
    Reflect.deleteProperty(dialogPrototype, 'showModal');
  }

  if (originalClose) {
    Object.defineProperty(
      dialogPrototype,
      'close',
      originalClose
    );
  } else {
    Reflect.deleteProperty(dialogPrototype, 'close');
  }
});

const renderDetails = (venueId = 'venue-001') =>
  render(
    <MemoryRouter initialEntries={[`/venues/${venueId}`]}>
      <Routes>
        <Route
          path="/venues"
          element={<h1>Venue browsing page</h1>}
        />
        <Route
          path="/venues/:venueId"
          element={<VenueDetails />}
        />
      </Routes>
    </MemoryRouter>
  );

const openPhotoViewer = () => {
  const trigger = screen.getByRole('button', {
    name: 'Open main venue photo'
  });

  trigger.focus();
  fireEvent.click(trigger);

  return {
    trigger,
    dialog: screen.getByRole('dialog')
  };
};

describe('Venue details accessibility', () => {
  test('groups event nature radio buttons using a fieldset', () => {
    renderDetails();

    const group = screen.getByRole('group', {
      name: 'Event nature'
    });

    expect(group.tagName).toBe('FIELDSET');

    expect(
      within(group).getByRole('radio', {
        name: 'Professional'
      })
    ).toBeInTheDocument();

    expect(
      within(group).getByRole('radio', {
        name: 'Private'
      })
    ).toBeInTheDocument();
  });

  test('allows selecting either event nature', () => {
    renderDetails();

    const professional = screen.getByRole('radio', {
      name: 'Professional'
    });

    const privateEvent = screen.getByRole('radio', {
      name: 'Private'
    });

    fireEvent.click(professional);

    expect(professional).toBeChecked();
    expect(privateEvent).not.toBeChecked();

    fireEvent.click(privateEvent);

    expect(privateEvent).toBeChecked();
    expect(professional).not.toBeChecked();
  });

  test('provides an accessible accommodation checkbox', () => {
    renderDetails();

    const checkbox = screen.getByRole('checkbox', {
      name: 'Need accommodation?'
    });

    expect(checkbox).not.toBeChecked();

    fireEvent.click(checkbox);

    expect(checkbox).toBeChecked();

    fireEvent.click(checkbox);

    expect(checkbox).not.toBeChecked();
  });

  test('opens the photo viewer as a native dialog', () => {
    renderDetails();

    const { dialog } = openPhotoViewer();

    expect(dialog.tagName).toBe('DIALOG');
    expect(dialog).toHaveAttribute('open');
    expect(dialog).toHaveAccessibleName();
  });

  test('focuses the photo viewer close button', () => {
    renderDetails();

    const { dialog } = openPhotoViewer();

    expect(
      within(dialog).getByRole('button', {
        name: 'Close photo viewer'
      })
    ).toHaveFocus();
  });

  test('supports next and previous photo navigation', () => {
    renderDetails();

    const { dialog } = openPhotoViewer();

    const originalImage = within(dialog)
      .getByRole('img')
      .getAttribute('src');

    fireEvent.click(
      within(dialog).getByRole('button', {
        name: 'Next photo'
      })
    );

    expect(
      within(dialog).getByRole('img')
    ).not.toHaveAttribute('src', originalImage);

    fireEvent.click(
      within(dialog).getByRole('button', {
        name: 'Previous photo'
      })
    );

    expect(
      within(dialog).getByRole('img')
    ).toHaveAttribute('src', originalImage);
  });

  test('closes the photo viewer and restores focus', () => {
    renderDetails();

    const { trigger, dialog } = openPhotoViewer();

    fireEvent.click(
      within(dialog).getByRole('button', {
        name: 'Close photo viewer'
      })
    );

    expect(
      screen.queryByRole('dialog')
    ).not.toBeInTheDocument();

    expect(trigger).toHaveFocus();
  });

  test('handles the native dialog cancel event', () => {
    renderDetails();

    const { trigger, dialog } = openPhotoViewer();

    fireEvent(
      dialog,
      new Event('cancel', {
        bubbles: true,
        cancelable: true
      })
    );

    expect(
      screen.queryByRole('dialog')
    ).not.toBeInTheDocument();

    expect(trigger).toHaveFocus();
  });

  test('supports dismissing the photo viewer through its backdrop', () => {
    renderDetails();

    const { dialog } = openPhotoViewer();

    fireEvent.click(
      within(dialog).getByRole('button', {
        name: /^Dismiss /
      })
    );

    expect(
      screen.queryByRole('dialog')
    ).not.toBeInTheDocument();
  });

  test('opens an accessible video preview dialog', () => {
    renderDetails();

    const preview = screen.getAllByRole('button', {
      name: /^View .* preview$/
    })[0];

    preview.focus();
    fireEvent.click(preview);

    const dialog = screen.getByRole('dialog');

    expect(dialog.tagName).toBe('DIALOG');
    expect(dialog).toHaveAccessibleName();

    const closeButton = within(dialog).getByRole('button', {
      name: 'Close video preview'
    });

    expect(closeButton).toHaveFocus();

    fireEvent.click(closeButton);

    expect(
      screen.queryByRole('dialog')
    ).not.toBeInTheDocument();

    expect(preview).toHaveFocus();
  });

  test('supports opening and closing a single-image venue gallery', () => {
    renderDetails('venue-004');

    const { trigger, dialog } = openPhotoViewer();

    expect(
      within(dialog).getByRole('img')
    ).toBeInTheDocument();

    fireEvent.click(
      within(dialog).getByRole('button', {
        name: 'Close photo viewer'
      })
    );

    expect(
      screen.queryByRole('dialog')
    ).not.toBeInTheDocument();

    expect(trigger).toHaveFocus();
  });
});