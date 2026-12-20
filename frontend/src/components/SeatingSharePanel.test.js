import {
  render,
  screen,
  fireEvent,
  within,
  waitFor
} from '@testing-library/react';

import SeatingSharePanel, {
  createSeatingShareData,
  createSeatingShareText
} from './SeatingSharePanel';

import {
  createSeatingPlanImage
} from '../utils/seatingPlanImage';

function createProps(overrides = {}) {
  return {
    eventTitle: 'Summer Wedding',
    plan: {
      tables: [
        {
          id: 'table-1',
          name: 'Family Table',
          capacity: 8,
          guestIds: ['guest-1']
        }
      ]
    },
    summary: {
      tableCount: 1,
      totalCapacity: 8,
      assignedGuests: 1,
      unassignedGuests: 1,
      availableSeats: 7
    },
    guestsById: new Map([
      [
        'guest-1',
        {
          id: 'guest-1',
          name: 'Ahmed Hassan',
          email: 'ahmed@example.com',
          phone: '01012345678',
          status: 'Confirmed'
        }
      ],
      [
        'guest-2',
        {
          id: 'guest-2',
          name: 'Sara Ali',
          email: 'sara@example.com',
          status: 'Pending'
        }
      ]
    ]),
    ...overrides
  };
}

function previewPlan() {
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Preview seating plan'
    })
  );
}

function chooseRecipient(value) {
  fireEvent.change(
    screen.getByLabelText('Prepare plan for'),
    {
      target: { value }
    }
  );
}

function mockCanvas(encodingFails = false) {
  const context = {
    scale: jest.fn(),
    fillRect: jest.fn(),
    strokeRect: jest.fn(),
    fillText: jest.fn(),
    measureText: jest.fn((value) => ({
      width: Array.from(String(value)).length * 8
    }))
  };

  jest
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue(context);

  jest
    .spyOn(HTMLCanvasElement.prototype, 'toBlob')
    .mockImplementation((callback, type) => {
      callback(
        encodingFails
          ? null
          : new Blob(['image-data'], { type })
      );
    });

  return context;
}

describe('Seating Share Panel', () => {
  const originalCreateObjectURL =
    window.URL.createObjectURL;

  const originalRevokeObjectURL =
    window.URL.revokeObjectURL;

  afterEach(() => {
    window.URL.createObjectURL =
      originalCreateObjectURL;

    window.URL.revokeObjectURL =
      originalRevokeObjectURL;

    jest.restoreAllMocks();
  });

  test('renders the seating plan sharing section', () => {
    render(
      <SeatingSharePanel {...createProps()} />
    );

    expect(
      screen.getByRole('heading', {
        name: 'Share seating plan'
      })
    ).toBeInTheDocument();
  });

  test('defaults to the venue provider', () => {
    render(
      <SeatingSharePanel {...createProps()} />
    );

    expect(
      screen.getByLabelText('Prepare plan for')
    ).toHaveValue('venue');
  });

  test('explains how to share the downloaded seating plan manually', () => {
    render(
      <SeatingSharePanel {...createProps()} />
    );

    const instruction = screen.getByText(
      /Download your seating plan to share it manually with your selected recipient/
    );

    expect(instruction).toBeInTheDocument();

    expect(instruction).toHaveClass(
      'gather-seating-share-note'
    );

    expect(
      screen.queryByText(
        /Online sharing is not connected yet/
      )
    ).not.toBeInTheDocument();
  });

  test('displays the seating plan preview', () => {
    render(
      <SeatingSharePanel {...createProps()} />
    );

    previewPlan();

    const table = screen.getByRole('table', {
      name: 'Table arrangements'
    });

    expect(
      within(table).getByRole('rowheader', {
        name: 'Family Table'
      })
    ).toBeInTheDocument();

    expect(
      within(table).getByText('8')
    ).toBeInTheDocument();

    expect(
      within(table).getByText('1')
    ).toBeInTheDocument();

    expect(
      within(table).getByText('7')
    ).toBeInTheDocument();
  });

  test('allows the preview to be hidden', () => {
    render(
      <SeatingSharePanel {...createProps()} />
    );

    previewPlan();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Hide preview'
      })
    );

    expect(
      screen.queryByRole('table', {
        name: 'Table arrangements'
      })
    ).not.toBeInTheDocument();
  });

  test('excludes guest names from venue provider previews', () => {
    render(
      <SeatingSharePanel {...createProps()} />
    );

    previewPlan();

    expect(
      screen.queryByText('Ahmed Hassan')
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('checkbox', {
        name: /Include assigned guest names/
      })
    ).not.toBeInTheDocument();
  });

  test('excludes guest names from planner previews by default', () => {
    render(
      <SeatingSharePanel {...createProps()} />
    );

    chooseRecipient('planner');
    previewPlan();

    expect(
      screen.getByRole('checkbox', {
        name: /Include assigned guest names/
      })
    ).not.toBeChecked();

    expect(
      screen.queryByText('Ahmed Hassan')
    ).not.toBeInTheDocument();
  });

  test('allows assigned guest names when explicitly enabled', () => {
    render(
      <SeatingSharePanel {...createProps()} />
    );

    chooseRecipient('planner');

    fireEvent.click(
      screen.getByRole('checkbox', {
        name: /Include assigned guest names/
      })
    );

    previewPlan();

    expect(
      screen.getByText('Ahmed Hassan')
    ).toBeInTheDocument();

    expect(
      screen.queryByText('Sara Ali')
    ).not.toBeInTheDocument();

    expect(
      screen.queryByText('ahmed@example.com')
    ).not.toBeInTheDocument();
  });

  test('resets guest name permissions when switching recipients', () => {
    render(
      <SeatingSharePanel {...createProps()} />
    );

    chooseRecipient('planner');

    fireEvent.click(
      screen.getByRole('checkbox', {
        name: /Include assigned guest names/
      })
    );

    chooseRecipient('venue');
    chooseRecipient('planner');

    expect(
      screen.getByRole('checkbox', {
        name: /Include assigned guest names/
      })
    ).not.toBeChecked();
  });

  test('displays the optional recipient name in the preview', () => {
    render(
      <SeatingSharePanel {...createProps()} />
    );

    fireEvent.change(
      screen.getByLabelText('Recipient name (optional)'),
      {
        target: {
          value: 'Garden Venue'
        }
      }
    );

    previewPlan();

    expect(
      screen.getByText(
        'Prepared for: Venue provider — Garden Venue'
      )
    ).toBeInTheDocument();
  });

  test('disables downloading when there are no tables', () => {
    render(
      <SeatingSharePanel
        {...createProps({
          plan: { tables: [] },
          summary: {
            tableCount: 0,
            totalCapacity: 0,
            assignedGuests: 0,
            unassignedGuests: 2,
            availableSeats: 0
          }
        })}
      />
    );

    expect(
      screen.getByRole('button', {
        name: 'Download seating plan (PNG)'
      })
    ).toBeDisabled();
  });

  test('updates the preview when the seating plan changes', () => {
    const props = createProps();

    const result = render(
      <SeatingSharePanel {...props} />
    );

    previewPlan();

    result.rerender(
      <SeatingSharePanel
        {...props}
        plan={{
          tables: [
            {
              id: 'table-1',
              name: 'Updated Table',
              capacity: 10,
              guestIds: ['guest-1']
            }
          ]
        }}
        summary={{
          tableCount: 1,
          totalCapacity: 10,
          assignedGuests: 1,
          unassignedGuests: 1,
          availableSeats: 9
        }}
      />
    );

    expect(
      screen.getByRole('rowheader', {
        name: 'Updated Table'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('rowheader', {
        name: 'Family Table'
      })
    ).not.toBeInTheDocument();
  });

  test('creates a downloadable PNG seating plan', async () => {
    const context = mockCanvas();

    window.URL.createObjectURL =
      jest.fn(() => 'blob:gather-test');

    window.URL.revokeObjectURL = jest.fn();

    let downloadedFilename;

    jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function () {
        downloadedFilename = this.download;
      });

    render(
      <SeatingSharePanel {...createProps()} />
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Download seating plan (PNG)'
      })
    );

    expect(
      await screen.findByRole('status')
    ).toHaveTextContent('Image download started');

    expect(
      window.URL.createObjectURL
    ).toHaveBeenCalledWith(
      expect.any(Blob)
    );

    const downloadedBlob =
      window.URL.createObjectURL.mock.calls[0][0];

    expect(downloadedBlob.type)
      .toBe('image/png');

    expect(downloadedFilename)
      .toBe('Gather-seating-plan.png');

    expect(context.fillText)
      .toHaveBeenCalledWith(
        'Family Table',
        expect.any(Number),
        expect.any(Number)
      );

    const renderedText = context.fillText.mock.calls
      .map(([value]) => value)
      .join('\n');

    expect(renderedText).not.toContain('Ahmed Hassan');
    expect(renderedText).not.toContain('ahmed@example.com');

    await waitFor(
      () => {
        expect(
          window.URL.revokeObjectURL
        ).toHaveBeenCalledWith('blob:gather-test');
      },
      { timeout: 2500 }
    );
  });

  test('shows an error when the download cannot be created', async () => {
    mockCanvas();

    window.URL.createObjectURL =
      jest.fn(() => {
        throw new Error('Download unavailable');
      });

    render(
      <SeatingSharePanel {...createProps()} />
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Download seating plan (PNG)'
      })
    );

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'The seating plan could not be downloaded'
    );
  });

  test('exports table capacities without guest names for providers', () => {
    const data = createSeatingShareData({
      ...createProps(),
      recipient: 'venue',
      recipientName: 'Garden Venue',
      includeNames: true
    });

    const exported = createSeatingShareText(data);

    expect(exported).toContain('Summer Wedding');
    expect(exported).toContain('Venue provider');
    expect(exported).toContain('Garden Venue');
    expect(exported).toContain('Table: Family Table');
    expect(exported).toContain('Capacity: 8');
    expect(exported).toContain('Assigned: 1');
    expect(exported).toContain('Available: 7');

    expect(exported).not.toContain('Ahmed Hassan');
    expect(exported).not.toContain('ahmed@example.com');
    expect(exported).not.toContain('01012345678');
  });

  test('exports assigned names for an opted-in planner without contacts', () => {
    const data = createSeatingShareData({
      ...createProps(),
      recipient: 'planner',
      recipientName: 'Wedding Planner',
      includeNames: true
    });

    const exported = createSeatingShareText(data);

    expect(exported).toContain('Event planner');
    expect(exported).toContain('Ahmed Hassan');

    expect(exported).not.toContain('Sara Ali');
    expect(exported).not.toContain('ahmed@example.com');
    expect(exported).not.toContain('01012345678');
  });

  test('renders authorized assigned names on the planner image', async () => {
    const context = mockCanvas();

    const data = createSeatingShareData({
      ...createProps(),
      recipient: 'planner',
      recipientName: 'Wedding Planner',
      includeNames: true
    });

    const image = await createSeatingPlanImage(data);

    const renderedText = context.fillText.mock.calls
      .map(([value]) => value)
      .join('\n');

    expect(image.type).toBe('image/png');
    expect(renderedText).toContain('Gather.');
    expect(renderedText).toContain('Summer Wedding');
    expect(renderedText).toContain('Wedding Planner');
    expect(renderedText).toContain('Ahmed Hassan');

    expect(renderedText).not.toContain('Sara Ali');
    expect(renderedText).not.toContain('ahmed@example.com');
    expect(renderedText).not.toContain('01012345678');
  });

  test('rejects an image that could not be encoded', async () => {
    mockCanvas(true);

    const data = createSeatingShareData({
      ...createProps(),
      recipient: 'venue',
      recipientName: '',
      includeNames: false
    });

    await expect(
      createSeatingPlanImage(data)
    ).rejects.toThrow(
      'Unable to generate the seating image.'
    );
  });
});