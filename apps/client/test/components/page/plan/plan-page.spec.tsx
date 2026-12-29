import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PlanPage } from '@/components/page/plan';
import { LanguageProvider } from '@/i18n';
import { PlanProvider, reorderStopList, type PlanStopItem } from '@/lib/plan-context';
import { ApiRequestError } from '@/lib/api';
import {
  createPlan,
  deletePlan,
  fetchPlanById,
  fetchPlans,
  sharePlan,
  updatePlan,
} from '@/lib/plans-api';

const session = vi.hoisted(() => ({ user: { id: 'user-1' } as unknown }));
const navigate = vi.hoisted(() => vi.fn());

vi.mock('@/lib/permissions', () => ({
  usePermissions: () => ({
    user: session.user,
    isLoading: false,
    permissions: [],
    has: () => false,
  }),
}));

vi.mock('@/lib/plans-api', () => ({
  createPlan: vi.fn(),
  deletePlan: vi.fn(),
  fetchPlanById: vi.fn(),
  fetchPlans: vi.fn(),
  sharePlan: vi.fn(),
  updatePlan: vi.fn(),
}));

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, ...props }: { children: React.ReactNode } & Record<string, unknown>) => (
    <a {...props}>{children}</a>
  ),
  useNavigate: () => navigate,
}))

const stopOne: PlanStopItem = {
  placeId: 'coconut-park-cafe',
  name: 'Coconut Park Cafe',
  area: 'Chamkar Mon',
  image: 'https://example.com/cafe.webp',
  lat: 11.553,
  lng: 104.92,
};

const stopTwo: PlanStopItem = {
  placeId: 'tsutaya-bkk1',
  name: 'Tatsuya Bookstore Cafe',
  area: 'BKK1',
  image: 'https://example.com/bookstore.webp',
  lat: 11.5564,
  lng: 104.9282,
};

const stopWithoutCoordinates: PlanStopItem = {
  placeId: 'no-coordinates-place',
  name: 'No Coordinates Place',
  area: 'Toul Kork',
  image: 'https://example.com/place.webp',
};

const savedPlan = {
  id: 'plan-1',
  title: 'Weekend food tour',
  items: [
    {
      id: 'item-2',
      placeId: stopTwo.placeId,
      order: 1,
      placeName: stopTwo.name,
      nameKm: null,
      area: stopTwo.area,
      image: stopTwo.image,
      lat: stopTwo.lat!,
      lng: stopTwo.lng!,
      startTime: '11:00',
      endTime: '12:00',
      notes: null,
      tags: ['cafe'],
    },
    {
      id: 'item-1',
      placeId: stopOne.placeId,
      order: 0,
      placeName: stopOne.name,
      nameKm: null,
      area: stopOne.area,
      image: stopOne.image,
      lat: stopOne.lat!,
      lng: stopOne.lng!,
      startTime: '09:00',
      endTime: '10:00',
      notes: null,
      tags: ['eat'],
    },
  ],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const secondPlan = {
  id: 'plan-2',
  title: 'Second plan',
  items: [
    {
      id: 'item-3',
      placeId: stopTwo.placeId,
      order: 0,
      placeName: stopTwo.name,
      nameKm: null,
      area: stopTwo.area,
      image: stopTwo.image,
      lat: stopTwo.lat!,
      lng: stopTwo.lng!,
      startTime: null,
      endTime: null,
      notes: null,
      tags: ['cafe'],
    },
  ],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const mockedCreatePlan = vi.mocked(createPlan);
const mockedDeletePlan = vi.mocked(deletePlan);
const mockedFetchPlanById = vi.mocked(fetchPlanById);
const mockedFetchPlans = vi.mocked(fetchPlans);
const mockedSharePlan = vi.mocked(sharePlan);
const mockedUpdatePlan = vi.mocked(updatePlan);

function renderPlanPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <PlanProvider>
          <PlanPage />
        </PlanProvider>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

describe('PlanPage', () => {
  beforeEach(() => {
    localStorage.setItem('tvna-language', 'en');
    localStorage.removeItem('tvna.plan.stops');
    vi.clearAllMocks();
    mockedFetchPlans.mockResolvedValue({ plans: [] });
    mockedSharePlan.mockResolvedValue({ token: 'a'.repeat(43) });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows the empty state when no stops are saved', () => {
    renderPlanPage();
    expect(screen.getByText(/no places in your plan yet/i)).toBeDefined();
  });

  it('renders saved stops, removes them, and builds a multi-stop directions link', async () => {
    localStorage.setItem(
      'tvna.plan.stops',
      JSON.stringify([stopOne, stopTwo]),
    );
    const user = userEvent.setup();
    renderPlanPage();

    expect(screen.getByText('Coconut Park Cafe')).toBeDefined();
    expect(screen.getByText('Tatsuya Bookstore Cafe')).toBeDefined();

    const directions = screen.getByRole('link', { name: /go now/i });
    expect(directions.getAttribute('href')).toContain('origin=11.553%2C104.92');
    expect(directions.getAttribute('href')).toContain('destination=11.5564%2C104.9282');

    await user.click(screen.getAllByRole('button', { name: /remove from plan/i })[0]!);
    expect(screen.getByText('Tatsuya Bookstore Cafe')).toBeDefined();
    expect(screen.queryByText('Coconut Park Cafe')).toBeNull();
  });

  it('reorders stops so numbers and waypoints follow the new order', () => {
    const original = [stopOne, stopTwo];
    const reordered = reorderStopList(
      original,
      stopOne.placeId,
      stopTwo.placeId,
    );

    expect(reordered.map((stop) => stop.placeId)).toEqual([
      stopTwo.placeId,
      stopOne.placeId,
    ]);
    expect(original.map((stop) => stop.placeId)).toEqual([
      stopOne.placeId,
      stopTwo.placeId,
    ]);
    expect(
      reorderStopList(original, 'missing', stopTwo.placeId),
    ).toEqual(original);
  });

  describe('Open in Google Maps on a stop', () => {
    const googleMapsUrl = 'https://maps.app.goo.gl/AbC123';
    const shortLinkStop = { ...stopWithoutCoordinates, googleMapsUrl };
    const store = (stops: unknown[]) =>
      localStorage.setItem('tvna.plan.stops', JSON.stringify(stops));

    it('links each stop that has a link, named after the stop, even without coordinates', () => {
      store([stopOne, shortLinkStop]);
      renderPlanPage();

      const link = screen.getByRole('link', {
        name: 'Open No Coordinates Place in Google Maps',
      });
      expect(link.getAttribute('href')).toBe(googleMapsUrl);
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
      expect(screen.getAllByRole('link', { name: /in google maps/i })).toHaveLength(1);
    });

    it('is named after the stop in Khmer', () => {
      localStorage.setItem('tvna-language', 'km');
      store([shortLinkStop]);
      renderPlanPage();

      expect(
        screen.getByRole('link', { name: 'បើក No Coordinates Place ក្នុង Google Maps' }),
      ).toBeDefined();
    });

    it('does not pass Enter or Space on to the drag handle', () => {
      store([shortLinkStop]);
      renderPlanPage();
      const link = screen.getByRole('link', { name: /in google maps/i });

      // Not prevented, so the browser still follows the link.
      expect(fireEvent.keyDown(link, { code: 'Enter', key: 'Enter' })).toBe(true);
      expect(fireEvent.keyDown(link, { code: 'Space', key: ' ' })).toBe(true);
      const card = screen.getByRole('button', { name: /drag to reorder/i });
      expect(card.getAttribute('aria-pressed')).toBeNull();
    });

    it('starts no drag when the pointer moves from the link', () => {
      store([shortLinkStop]);
      renderPlanPage();
      const card = screen.getByRole('button', { name: /drag to reorder/i });
      const dragFrom = (element: Element) => {
        fireEvent.pointerDown(element, { button: 0, isPrimary: true, clientX: 0, clientY: 0 });
        fireEvent.pointerMove(document, { clientX: 0, clientY: 20 });
        const dragging = card.getAttribute('aria-pressed') === 'true';
        fireEvent.pointerUp(document);
        return dragging;
      };

      expect(dragFrom(screen.getByRole('link', { name: /in google maps/i }))).toBe(false);
      // The same movement elsewhere on the card does start one.
      expect(dragFrom(screen.getByText('No Coordinates Place'))).toBe(true);
    });

    it.each([
      ['javascript:alert(1)'],
      ['https://evil.com/maps'],
      ['https://maps.google.com/url?q=https://evil.com'],
      [{ href: 'https://www.google.com/maps' }],
    ])('never links the stored value %j', (stored) => {
      store([{ ...stopOne, googleMapsUrl: stored }]);
      renderPlanPage();

      expect(screen.queryByRole('link', { name: /in google maps/i })).toBeNull();
      expect(screen.getByRole('link', { name: /go now/i }).getAttribute('href')).toContain(
        'https://www.google.com/maps/dir/?api=1&destination=',
      );
    });

    it('opens a saved draft from before links were stored', () => {
      store([stopOne]);
      renderPlanPage();

      expect(screen.getByText('Coconut Park Cafe')).toBeDefined();
      expect(screen.queryByRole('link', { name: /in google maps/i })).toBeNull();
    });
  });

  it('exposes a drag handle for each stop', () => {
    localStorage.setItem(
      'tvna.plan.stops',
      JSON.stringify([stopOne, stopTwo]),
    );
    renderPlanPage();
    expect(
      screen.getAllByRole('button', { name: /drag to reorder/i }),
    ).toHaveLength(2);
  });

  it('allows user to assign start and end times', async () => {
    localStorage.setItem(
      'tvna.plan.stops',
      JSON.stringify([stopOne]),
    );
    const user = userEvent.setup();
    renderPlanPage();

    const startInput = screen.getByLabelText(/coconut park cafe start time/i);
    const endInput = screen.getByLabelText(/coconut park cafe end time/i);

    await user.type(startInput, '09:00');
    expect((startInput as HTMLInputElement).value).toBe('09:00');

    await user.type(endInput, '10:30');
    expect((endInput as HTMLInputElement).value).toBe('10:30');
  });

  it('allows user to select and toggle category tags', async () => {
    localStorage.setItem(
      'tvna.plan.stops',
      JSON.stringify([stopOne]),
    );
    const user = userEvent.setup();
    renderPlanPage();

    const cafeTag = screen.getByRole('button', { name: /cafe tag/i });
    expect(cafeTag.getAttribute('aria-pressed')).toBe('false');

    await user.click(cafeTag);
    expect(cafeTag.getAttribute('aria-pressed')).toBe('true');

    await user.click(cafeTag);
    expect(cafeTag.getAttribute('aria-pressed')).toBe('false');
  });

  it('shows inline error when end time occurs before start time', async () => {
    localStorage.setItem(
      'tvna.plan.stops',
      JSON.stringify([stopOne]),
    );
    const user = userEvent.setup();
    renderPlanPage();

    const startInput = screen.getByLabelText(/coconut park cafe start time/i);
    const endInput = screen.getByLabelText(/coconut park cafe end time/i);

    await user.type(startInput, '11:00');
    await user.type(endInput, '10:00');

    expect(
      screen.getByText(/end time must be after start time/i),
    ).toBeDefined();
    expect(startInput.getAttribute('aria-invalid')).toBe('true');
  });

  it('shows inline error when stops are scheduled out of sequence', () => {
    const outOfOrderStopOne: PlanStopItem = {
      ...stopOne,
      startTime: '14:00',
      endTime: '15:00',
    };
    const outOfOrderStopTwo: PlanStopItem = {
      ...stopTwo,
      startTime: '09:00',
      endTime: '10:00',
    };

    localStorage.setItem(
      'tvna.plan.stops',
      JSON.stringify([outOfOrderStopOne, outOfOrderStopTwo]),
    );
    renderPlanPage();

    expect(
      screen.getByText(/scheduled out of sequence: occurs before coconut park cafe/i),
    ).toBeDefined();
    expect(screen.getByText(/schedule conflicts detected/i)).toBeDefined();
  });

  it('shows inline warning when stops have overlapping times', () => {
    const overlappingStopOne: PlanStopItem = {
      ...stopOne,
      startTime: '10:00',
      endTime: '11:30',
    };
    const overlappingStopTwo: PlanStopItem = {
      ...stopTwo,
      startTime: '11:00',
      endTime: '12:30',
    };

    localStorage.setItem(
      'tvna.plan.stops',
      JSON.stringify([overlappingStopOne, overlappingStopTwo]),
    );
    renderPlanPage();

    expect(
      screen.getByText(/time overlap: overlaps with coconut park cafe/i),
    ).toBeDefined();
  });

  it('saves the plan name, places, times, tags, and timeline ordering', async () => {
    localStorage.setItem(
      'tvna.plan.stops',
      JSON.stringify([
        { ...stopOne, startTime: '09:00', endTime: '10:00', tags: ['eat'] },
        { ...stopTwo, startTime: '11:00', endTime: '12:00', tags: ['cafe'] },
      ]),
    );
    mockedCreatePlan.mockResolvedValue(savedPlan);
    const user = userEvent.setup();
    renderPlanPage();

    await user.type(screen.getByLabelText(/plan name/i), 'Weekend food tour');
    await user.click(screen.getByRole('button', { name: /save plan/i }));

    expect(mockedCreatePlan).toHaveBeenCalledWith({
      title: 'Weekend food tour',
      items: [
        {
          placeId: stopOne.placeId,
          startTime: '09:00',
          endTime: '10:00',
          tags: ['eat'],
        },
        {
          placeId: stopTwo.placeId,
          startTime: '11:00',
          endTime: '12:00',
          tags: ['cafe'],
        },
      ],
    });
    expect(await screen.findByText(/plan saved to your account/i)).toBeDefined();
  });

  it('opens a saved plan and restores its timeline order, times, and tags', async () => {
    mockedFetchPlans.mockResolvedValue({ plans: [savedPlan] });
    mockedFetchPlanById.mockResolvedValue(savedPlan);
    mockedUpdatePlan.mockResolvedValue(savedPlan);
    const user = userEvent.setup();
    renderPlanPage();

    await screen.findByRole('option', { name: 'Weekend food tour' });
    await user.selectOptions(
      screen.getByLabelText(/select a saved plan/i),
      'plan-1',
    );
    await user.click(screen.getByRole('button', { name: /open plan/i }));

    expect(await screen.findByText('Coconut Park Cafe')).toBeDefined();
    const timelineStops = screen.getAllByRole('listitem');
    expect(timelineStops[0]?.textContent).toContain('Coconut Park Cafe');
    expect(timelineStops[1]?.textContent).toContain('Tatsuya Bookstore Cafe');
    expect(
      (screen.getByLabelText(/coconut park cafe start time/i) as HTMLInputElement)
        .value,
    ).toBe('09:00');
    expect(
      within(timelineStops[0]!).getByRole('button', { name: /eat tag/i })
        .getAttribute('aria-pressed'),
    ).toBe('true');
    expect(mockedFetchPlanById.mock.calls[0]?.[0]).toBe('plan-1');

    await user.clear(screen.getByLabelText(/coconut park cafe start time/i));
    await user.type(
      screen.getByLabelText(/coconut park cafe start time/i),
      '09:30',
    );
    await user.click(screen.getByRole('button', { name: /save plan/i }));

    expect(mockedUpdatePlan).toHaveBeenCalledWith('plan-1', {
      title: 'Weekend food tour',
      items: [
        {
          placeId: stopOne.placeId,
          startTime: '09:30',
          endTime: '10:00',
          tags: ['eat'],
        },
        {
          placeId: stopTwo.placeId,
          startTime: '11:00',
          endTime: '12:00',
          tags: ['cafe'],
        },
      ],
    });
  });

  it('deletes a selected saved plan after confirmation', async () => {
    mockedFetchPlans
      .mockResolvedValueOnce({ plans: [savedPlan] })
      .mockResolvedValueOnce({ plans: [] });
    mockedDeletePlan.mockResolvedValue(undefined);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const user = userEvent.setup();
    renderPlanPage();

    await screen.findByRole('option', { name: 'Weekend food tour' });
    await user.selectOptions(
      screen.getByLabelText(/select a saved plan/i),
      'plan-1',
    );
    await user.click(screen.getByRole('button', { name: /delete plan/i }));

    expect(mockedDeletePlan.mock.calls[0]?.[0]).toBe('plan-1');
    expect(await screen.findByText(/you haven't saved any plans yet/i))
      .toBeDefined();
  });

  it('shows a localized message, not server field text, on validation errors', async () => {
    localStorage.setItem(
      'tvna.plan.stops',
      JSON.stringify([{ ...stopOne, startTime: '11:00', endTime: '10:00' }]),
    );
    mockedCreatePlan.mockRejectedValue(
      new ApiRequestError('Validation failed', 'VALIDATION_ERROR', 400, [
        {
          path: 'items.0.endTime',
          message: 'End time must be after start time',
          code: 'custom',
        },
      ]),
    );
    const user = userEvent.setup();
    renderPlanPage();

    await user.type(screen.getByLabelText(/plan name/i), 'Invalid schedule');
    await user.click(screen.getByRole('button', { name: /save plan/i }));

    expect(
      await screen.findByText(
        'Please check your details and try again.',
      ),
    ).toBeDefined();
    expect(screen.queryByText('Validation failed')).toBeNull();
    // Only the client-side inline check still says this; the server copy is gone.
    expect(
      screen.getAllByText('End time must be after start time'),
    ).toHaveLength(1);
  });

  it('redirects guests to sign-in with the planner as their return URL', async () => {
    session.user = null;
    try {
      const user = userEvent.setup();
      renderPlanPage();

      await user.click(await screen.findByRole('button', { name: /sign in/i }));

      expect(navigate).toHaveBeenCalledWith({
        to: '/sign-in',
        search: { redirect: '/plan' },
      });
    } finally {
      session.user = { id: 'user-1' };
    }
  });

  describe('T5 characterization', () => {
    describe('directions link', () => {
      it('renders no directions link when no stop has coordinates', () => {
        localStorage.setItem(
          'tvna.plan.stops',
          JSON.stringify([stopWithoutCoordinates]),
        );
        renderPlanPage();

        expect(
          screen.queryByRole('link', { name: /go now/i }),
        ).toBeNull();
        expect(
          screen.getByText(/no coordinates and cannot be included/i),
        ).toBeDefined();
      });

      it('uses the only located stop as destination without waypoints', () => {
        localStorage.setItem('tvna.plan.stops', JSON.stringify([stopOne]));
        renderPlanPage();

        const link = screen.getByRole('link', { name: /go now/i });
        expect(link.getAttribute('href')).toContain(
          'destination=11.553%2C104.92',
        );
        expect(link.getAttribute('href')).not.toContain('waypoints=');
      });

      it('preserves destination/waypoint order and omits unlocated stops', () => {
        localStorage.setItem(
          'tvna.plan.stops',
          JSON.stringify([stopOne, stopWithoutCoordinates, stopTwo]),
        );
        renderPlanPage();

        const link = screen.getByRole('link', { name: /go now/i });
        const href = link.getAttribute('href')!;
        // The route runs from the first located stop to the last; the unlocated
        // middle stop is omitted entirely.
        expect(href).toContain('origin=11.553%2C104.92');
        expect(href).toContain('destination=11.5564%2C104.9282');
        expect(href).not.toContain('waypoints=');
      });
    });

    it('sets the title input and select value when opening a saved plan', async () => {
      mockedFetchPlans.mockResolvedValue({ plans: [savedPlan] });
      mockedFetchPlanById.mockResolvedValue(savedPlan);
      const user = userEvent.setup();
      renderPlanPage();

      await screen.findByRole('option', { name: 'Weekend food tour' });
      await user.selectOptions(
        screen.getByLabelText(/select a saved plan/i),
        'plan-1',
      );
      await user.click(screen.getByRole('button', { name: /open plan/i }));

      await screen.findByText('Coconut Park Cafe');
      expect(
        (screen.getByLabelText(/plan name/i) as HTMLInputElement).value,
      ).toBe('Weekend food tour');
      expect(
        (screen.getByLabelText(/select a saved plan/i) as HTMLSelectElement)
          .value,
      ).toBe('plan-1');
    });

    it('clears the title and timeline when deleting the currently loaded plan', async () => {
      mockedFetchPlans
        .mockResolvedValueOnce({ plans: [savedPlan] })
        .mockResolvedValueOnce({ plans: [] });
      mockedFetchPlanById.mockResolvedValue(savedPlan);
      mockedDeletePlan.mockResolvedValue(undefined);
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      const user = userEvent.setup();
      renderPlanPage();

      await screen.findByRole('option', { name: 'Weekend food tour' });
      await user.selectOptions(
        screen.getByLabelText(/select a saved plan/i),
        'plan-1',
      );
      await user.click(screen.getByRole('button', { name: /open plan/i }));
      await screen.findByText('Coconut Park Cafe');

      await user.click(screen.getByRole('button', { name: /delete plan/i }));

      expect(await screen.findByText(/no places in your plan yet/i)).toBeDefined();
      expect(
        (screen.getByLabelText(/plan name/i) as HTMLInputElement).value,
      ).toBe('');
    });

    it('keeps the loaded plan intact when deleting a different selected plan', async () => {
      mockedFetchPlans
        .mockResolvedValueOnce({ plans: [savedPlan, secondPlan] })
        .mockResolvedValueOnce({ plans: [savedPlan] });
      mockedFetchPlanById.mockResolvedValue(savedPlan);
      mockedDeletePlan.mockResolvedValue(undefined);
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      const user = userEvent.setup();
      renderPlanPage();

      await screen.findByRole('option', { name: 'Weekend food tour' });
      // Load the first plan into the timeline.
      await user.selectOptions(
        screen.getByLabelText(/select a saved plan/i),
        'plan-1',
      );
      await user.click(screen.getByRole('button', { name: /open plan/i }));
      await screen.findByText('Coconut Park Cafe');

      // Select the other plan without opening it, then delete it.
      await user.selectOptions(
        screen.getByLabelText(/select a saved plan/i),
        'plan-2',
      );
      await user.click(screen.getByRole('button', { name: /delete plan/i }));

      await waitFor(() =>
        expect(mockedDeletePlan.mock.calls[0]?.[0]).toBe('plan-2'),
      );
      // The loaded timeline and title survive; the selection is cleared.
      expect(screen.getByText('Coconut Park Cafe')).toBeDefined();
      expect(
        (screen.getByLabelText(/plan name/i) as HTMLInputElement).value,
      ).toBe('Weekend food tour');
      expect(
        (screen.getByLabelText(/select a saved plan/i) as HTMLSelectElement)
          .value,
      ).toBe('');
    });

    it('clears title, selection, stops, and success feedback when starting a new plan', async () => {
      localStorage.setItem('tvna.plan.stops', JSON.stringify([stopOne]));
      mockedCreatePlan.mockResolvedValue(savedPlan);
      const user = userEvent.setup();
      renderPlanPage();

      await user.type(screen.getByLabelText(/plan name/i), 'Weekend food tour');
      await user.click(screen.getByRole('button', { name: /save plan/i }));

      // A successful save surfaces the success feedback and loads the plan.
      expect(
        await screen.findByText(/plan saved to your account/i),
      ).toBeDefined();
      expect(screen.getByText('Coconut Park Cafe')).toBeDefined();

      await user.click(screen.getByRole('button', { name: /new plan/i }));

      // Starting a new plan clears the feedback along with the loaded state.
      expect(
        screen.queryByText(/plan saved to your account/i),
      ).toBeNull();
      expect(
        (screen.getByLabelText(/plan name/i) as HTMLInputElement).value,
      ).toBe('');
      expect(
        (screen.getByLabelText(/select a saved plan/i) as HTMLSelectElement)
          .value,
      ).toBe('');
      expect(screen.getByText(/no places in your plan yet/i)).toBeDefined();
    });

    it('shows the error message and not the success message on save failure', async () => {
      localStorage.setItem('tvna.plan.stops', JSON.stringify([stopOne]));
      mockedCreatePlan.mockRejectedValue(
        new ApiRequestError('Save failed', 'SAVE_ERROR', 400),
      );
      const user = userEvent.setup();
      renderPlanPage();

      await user.type(screen.getByLabelText(/plan name/i), 'Doomed plan');
      await user.click(screen.getByRole('button', { name: /save plan/i }));

      expect(
        await screen.findByText(/unable to save this plan/i),
      ).toBeDefined();
      expect(screen.queryByText('Save failed')).toBeNull();
      expect(
        screen.queryByText(/plan saved to your account/i),
      ).toBeNull();
    });

    it('shows the localized error and not the empty state when loading plans fails with an empty message', async () => {
      mockedFetchPlans.mockRejectedValue(new Error(''));
      renderPlanPage();

      expect(
        await screen.findByText(/unable to open this plan/i),
      ).toBeDefined();
      expect(
        screen.queryByText(/saved any plans yet/i),
      ).toBeNull();
    });

    it('shows a localized message by code when loading plans fails', async () => {
      mockedFetchPlans.mockRejectedValue(
        new ApiRequestError('Too many requests from server', 'RATE_LIMITED', 429),
      );
      renderPlanPage();

      expect(
        await screen.findByText(/too many requests\. please wait/i),
      ).toBeDefined();
      expect(screen.queryByText('Too many requests from server')).toBeNull();
    });

    it('shows the fallback message when opening a saved plan fails', async () => {
      mockedFetchPlans.mockResolvedValue({ plans: [savedPlan] });
      mockedFetchPlanById.mockRejectedValue(new Error('Open exploded'));
      const user = userEvent.setup();
      renderPlanPage();

      await screen.findByRole('option', { name: 'Weekend food tour' });
      await user.selectOptions(
        screen.getByLabelText(/select a saved plan/i),
        'plan-1',
      );
      await user.click(screen.getByRole('button', { name: /open plan/i }));

      expect(
        await screen.findByText(/unable to open this plan/i),
      ).toBeDefined();
      expect(screen.queryByText('Open exploded')).toBeNull();
    });

    it('shows a localized message by code when deleting a saved plan fails', async () => {
      mockedFetchPlans.mockResolvedValue({ plans: [savedPlan] });
      mockedDeletePlan.mockRejectedValue(
        new ApiRequestError('Delete denied by server', 'FORBIDDEN', 403),
      );
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      const user = userEvent.setup();
      renderPlanPage();

      await screen.findByRole('option', { name: 'Weekend food tour' });
      await user.selectOptions(
        screen.getByLabelText(/select a saved plan/i),
        'plan-1',
      );
      await user.click(screen.getByRole('button', { name: /delete plan/i }));

      expect(
        await screen.findByText(/don't have permission/i),
      ).toBeDefined();
      expect(screen.queryByText('Delete denied by server')).toBeNull();
    });

    it('reorders stops with an actual keyboard drag', async () => {
      localStorage.setItem(
        'tvna.plan.stops',
        JSON.stringify([stopOne, stopTwo]),
      );

      // jsdom reports zero geometry, which defeats dnd-kit's keyboard
      // coordinate getter (it finds droppables below the collision rect).
      // Give each sortable <li> a distinct vertical slot instead.
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
        function (this: Element) {
          if (this.tagName === 'LI') {
            let index = 0;
            let sibling = this.previousElementSibling;
            while (sibling) {
              if (sibling.tagName === 'LI') index += 1;
              sibling = sibling.previousElementSibling;
            }
            const top = index * 120;
            const height = 100;
            return {
              top,
              bottom: top + height,
              left: 0,
              right: 200,
              width: 200,
              height,
              x: 0,
              y: top,
              toJSON: () => ({}),
            } as DOMRect;
          }
          return {
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            width: 0,
            height: 0,
            x: 0,
            y: 0,
            toJSON: () => ({}),
          } as DOMRect;
        },
      );
      // scrollIntoView is only reached when a scrollable ancestor exists;
      // jsdom reports none, so it is not called here.

      renderPlanPage();

      const handles = screen.getAllByRole('button', {
        name: /drag to reorder/i,
      });
      handles[0]!.focus();

      // `fireEvent` (not userEvent.keyboard) is deliberate: userEvent simulates
      // the browser's default key behavior, which preventDefaults the Space
      // keydown and trips dnd-kit's `nativeEvent.defaultPrevented` guard, so the
      // drag never activates.
      fireEvent.keyDown(handles[0]!, { code: 'Space', key: ' ' }); // lift
      // The keyboard sensor attaches its document keydown listener in a
      // setTimeout, so yield a macrotask before the movement key.
      await new Promise((resolve) => setTimeout(resolve, 0));
      fireEvent.keyDown(document, { code: 'ArrowDown', key: 'ArrowDown' });
      await new Promise((resolve) => setTimeout(resolve, 0));
      fireEvent.keyDown(document, { code: 'Space', key: ' ' }); // drop

      const timelineStops = screen.getAllByRole('listitem');
      expect(timelineStops[0]?.textContent).toContain(
        'Tatsuya Bookstore Cafe',
      );
      expect(timelineStops[1]?.textContent).toContain('Coconut Park Cafe');
    });
  });
});
