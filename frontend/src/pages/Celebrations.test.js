import {
  fireEvent,
  render,
  screen
} from '@testing-library/react';

import {
  MemoryRouter,
  Routes,
  Route,
  useLocation
} from 'react-router-dom';

import Celebrations from './Celebrations';

jest.mock('../components/Navbar', () => () => null);
jest.mock('../components/Footer', () => () => null);
jest.mock('../components/CelebrationsHero', () => () => null);

const occasions = [
  ['Birthdays', 'birthday'],
  ['Graduations', 'graduation'],
  ['Engagements', 'engagement'],
  ['Anniversaries', 'anniversary'],
  ['Private Parties', 'private-party'],
  ['Corporate Events', 'corporate']
];

function EventBuilderDestination() {
  const location = useLocation();

  return (
    <div>
      <span data-testid="destination-path">
        {location.pathname}{location.search}
      </span>

      <span data-testid="destination-occasion">
        {location.state?.occasion || ''}
      </span>
    </div>
  );
}

function renderCelebrations() {
  return render(
    <MemoryRouter
      initialEntries={['/events/celebrations']}
    >
      <Routes>
        <Route
          path="/events/celebrations"
          element={<Celebrations />}
        />

        <Route
          path="/event-builder"
          element={<EventBuilderDestination />}
        />
      </Routes>
    </MemoryRouter>
  );
}

describe('Celebrations Discovery', () => {
  test('displays the celebration search heading', () => {
    renderCelebrations();

    expect(
      screen.getByRole('heading', {
        name: 'Find Your Perfect Celebration'
      })
    ).toBeInTheDocument();
  });

  test('displays the occasion selection heading', () => {
    renderCelebrations();

    expect(
      screen.getByRole('heading', {
        name: 'What are we celebrating?'
      })
    ).toBeInTheDocument();
  });

  test.each(occasions)(
    'displays the %s occasion',
    (label) => {
      renderCelebrations();

      expect(
        screen.getByRole('button', {
          name: label
        })
      ).toBeInTheDocument();
    }
  );

  test('selects Birthdays by default', () => {
    renderCelebrations();

    expect(
      screen.getByRole('button', {
        name: 'Birthdays'
      })
    ).toHaveAttribute('aria-pressed', 'true');
  });

  test('selects only one occasion at a time', () => {
    renderCelebrations();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Anniversaries'
      })
    );

    expect(
      screen.getByRole('button', {
        name: 'Anniversaries'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    occasions
      .filter(([label]) => label !== 'Anniversaries')
      .forEach(([label]) => {
        expect(
          screen.getByRole('button', {
            name: label
          })
        ).toHaveAttribute('aria-pressed', 'false');
      });
  });

  test.each(occasions)(
    'updates the selected occasion to %s',
    (label) => {
      renderCelebrations();

      const button = screen.getByRole('button', {
        name: label
      });

      fireEvent.click(button);

      expect(button).toHaveAttribute(
        'aria-pressed',
        'true'
      );
    }
  );

  test.each(occasions)(
    'opens Event Builder with the selected %s occasion',
    (label, occasion) => {
      renderCelebrations();

      fireEvent.click(
        screen.getByRole('button', {
          name: label
        })
      );

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Start Planning'
        })
      );

      expect(
        screen.getByTestId('destination-path')
      ).toHaveTextContent('/event-builder?mode=new');

      expect(
        screen.getByTestId('destination-occasion')
      ).toHaveTextContent(occasion);
    }
  );

  test('starts a birthday event when no different occasion is selected', () => {
    renderCelebrations();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Start Planning'
      })
    );

    expect(
      screen.getByTestId('destination-path')
    ).toHaveTextContent('/event-builder?mode=new');

    expect(
      screen.getByTestId('destination-occasion')
    ).toHaveTextContent('birthday');
  });

  test('uses the most recently selected occasion', () => {
    renderCelebrations();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Graduations'
      })
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Corporate Events'
      })
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Start Planning'
      })
    );

    expect(
      screen.getByTestId('destination-occasion')
    ).toHaveTextContent('corporate');
  });

  test('provides a celebration occasion selection group', () => {
    renderCelebrations();

    expect(
      screen.getByRole('group', {
        name: 'Choose your celebration occasion'
      })
    ).toBeInTheDocument();
  });
});