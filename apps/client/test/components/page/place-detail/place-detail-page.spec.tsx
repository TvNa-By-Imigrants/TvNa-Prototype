import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PlaceDetailPage } from '@/components/page/place-detail';
import { LanguageProvider } from '@/i18n';
import { appEn } from '@/i18n/app-en';
import type { Place } from '@repo/contracts';

const mockNavigate = vi.fn();
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
}));

const mockPlace: Place = {
  id: 'tsutaya-bkk1',
  name: 'Tatsuya Bookstore Cafe',
  nameKm: 'ហាងសៀវភៅ និងកាហ្វេ តាតស៊ូយ៉ា',
  area: 'BKK1',
  province: 'Phnom Penh',
  category: 'Bookstore Cafe',
  categoryId: 'cafe',
  image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1/tsutaya.webp',
  photos: ['https://res.cloudinary.com/daqze8ogx/image/upload/v1/tsutaya.webp'],
  rating: 4.8,
  reviewsCount: 342,
  priceLevel: '$$',
  hours: '8:00 AM - 9:00 PM',
  is24Hours: false,
  isPartnered: true,
  address: 'Street 240, BKK1, Phnom Penh',
  description: 'Cozy atmosphere for reading and working with high-speed internet.',
  lat: 11.5564,
  lng: 104.9282,
  tags: ['books', 'coffee', 'matcha'],
};

function renderPage(props: Partial<React.ComponentProps<typeof PlaceDetailPage>> = {}) {
  const defaultProps = {
    place: mockPlace,
    onBack: vi.fn(),
  };

  return render(
    <LanguageProvider>
      <PlaceDetailPage {...defaultProps} {...props} />
    </LanguageProvider>,
  );
}

describe('PlaceDetailPage (DE Design)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem('tvna-language', 'en');
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'clipboard');
  });

  describe('Top Navigation Bar', () => {
    it('renders dedicated back button that invokes onBack', async () => {
      const user = userEvent.setup();
      const onBack = vi.fn();
      renderPage({ onBack });

      const backButton = screen.getByRole('button', { name: /back/i });
      expect(backButton).toBeDefined();

      await user.click(backButton);
      expect(onBack).toHaveBeenCalledTimes(1);
    });

    it('renders category badge and partner badge in top navigation bar', () => {
      renderPage();

      expect(screen.getAllByText('Bookstore Cafe').length).toBeGreaterThan(0);
      expect(screen.getByText('Partner')).toBeDefined();
    });

    it('renders share button with copy feedback', async () => {
      const user = userEvent.setup();
      renderPage();

      const shareButton = screen.getByRole('button', { name: /share/i });
      expect(shareButton).toBeDefined();

      await user.click(shareButton);
      await waitFor(() =>
        expect(screen.getByRole('status').textContent).toBe('Link copied to clipboard!'),
      );
    });
  });

  describe('Interactive Multi-Photo Gallery', () => {
    const multiPhotos = [
      'https://res.cloudinary.com/daqze8ogx/image/upload/v1/photo1.webp',
      'https://res.cloudinary.com/daqze8ogx/image/upload/v1/photo2.webp',
      'https://res.cloudinary.com/daqze8ogx/image/upload/v1/photo3.webp',
    ];

    it('renders single photo when custom photos are not provided', () => {
      renderPage();

      const image = screen.getByAltText('Tatsuya Bookstore Cafe - photo 1');
      expect(image).toBeDefined();
      expect(image.getAttribute('src')).toBe(mockPlace.image);
    });

    it('supports multiple photos with chevron controls and thumbnail strip', async () => {
      const user = userEvent.setup();
      renderPage({ photos: multiPhotos });

      // Starts on first photo
      const image1 = screen.getByAltText('Tatsuya Bookstore Cafe - photo 1');
      expect(image1.getAttribute('src')).toBe(multiPhotos[0]);
      expect(screen.getByText('1 of 3')).toBeDefined();

      // Click next photo button
      const nextBtn = screen.getByLabelText('Next photo');
      await user.click(nextBtn);

      // Now on second photo
      const image2 = screen.getByAltText('Tatsuya Bookstore Cafe - photo 2');
      expect(image2.getAttribute('src')).toBe(multiPhotos[1]);
      expect(screen.getByText('2 of 3')).toBeDefined();

      // Click previous photo button
      const prevBtn = screen.getByLabelText('Previous photo');
      await user.click(prevBtn);

      // Back to first photo
      const imageBack = screen.getByAltText('Tatsuya Bookstore Cafe - photo 1');
      expect(imageBack.getAttribute('src')).toBe(multiPhotos[0]);

      // Click 3rd thumbnail directly
      const thumb3 = screen.getByLabelText('Select photo 3');
      await user.click(thumb3);

      const image3 = screen.getByAltText('Tatsuya Bookstore Cafe - photo 3');
      expect(image3.getAttribute('src')).toBe(multiPhotos[2]);
    });
  });

  describe('Place Attributes & Venue Details', () => {
    it('correctly renders place name, Khmer name, and description', () => {
      renderPage();

      expect(screen.getAllByText('Tatsuya Bookstore Cafe').length).toBeGreaterThan(0);
      expect(screen.getAllByText('ហាងសៀវភៅ និងកាហ្វេ តាតស៊ូយ៉ា').length).toBeGreaterThan(0);
      expect(
        screen.getByText(
          'Cozy atmosphere for reading and working with high-speed internet.',
        ),
      ).toBeDefined();
    });

    it('correctly renders price level and operating hours', () => {
      renderPage();

      expect(screen.getByText('Moderate ($$)')).toBeDefined();
      expect(screen.getByText('8:00 AM - 9:00 PM')).toBeDefined();
    });

    it('correctly renders location text and GPS coordinates', () => {
      renderPage();

      expect(screen.getAllByText(/BKK1, Phnom Penh/i).length).toBeGreaterThan(0);
      expect(screen.getByText('Street 240, BKK1, Phnom Penh')).toBeDefined();
      expect(screen.getByText(/11.5564, 104.9282/)).toBeDefined();
    });

    it('correctly renders tags', () => {
      renderPage();

      expect(screen.getByText('#books')).toBeDefined();
      expect(screen.getByText('#coffee')).toBeDefined();
      expect(screen.getByText('#matcha')).toBeDefined();
    });
  });

  describe('Interactive 5-Star Rating Widget', () => {
    it('allows user to click a star and displays instant thank-you feedback', async () => {
      const user = userEvent.setup();
      renderPage();

      expect(screen.getByText('Rate this place')).toBeDefined();

      // Click the 5th star
      const star5 = screen.getByRole('button', { name: /rate 5 stars/i });
      await user.click(star5);

      // Verify instant feedback with rating
      expect(
        screen.getByText('Thank you for your rating! (5/5)'),
      ).toBeDefined();
    });
  });

  describe('Action Triggers ("View on Map" and "Add to Plan")', () => {
    it('triggers "View on Map" and navigates to /map', async () => {
      const user = userEvent.setup();
      const onViewOnMap = vi.fn();
      renderPage({ onViewOnMap });

      // There are both desktop and mobile CTA buttons
      const mapButtons = screen.getAllByRole('button', { name: /view on map/i });
      expect(mapButtons.length).toBeGreaterThan(0);

      await user.click(mapButtons[0]!);
      expect(onViewOnMap).toHaveBeenCalledWith(mockPlace);
    });

    it('triggers "Add to Plan" with visual checkmark confirmation', async () => {
      const user = userEvent.setup();
      const onAddToPlan = vi.fn();
      renderPage({ onAddToPlan });

      const planButtons = screen.getAllByRole('button', { name: /add to plan/i });
      expect(planButtons.length).toBeGreaterThan(0);

      await user.click(planButtons[0]!);
      expect(onAddToPlan).toHaveBeenCalledWith(mockPlace);

      // Verify confirmed visual feedback
      expect(screen.getAllByText('Added to Plan').length).toBeGreaterThan(0);
    });
  });

  describe('Characterization: share failure (D21)', () => {
    it('shows copy-failed feedback when the clipboard write rejects (D21)', async () => {
      const user = userEvent.setup();
      const writeText = vi.fn().mockRejectedValue(new Error('denied'));
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText },
        configurable: true,
      });
      renderPage();

      await user.click(screen.getByRole('button', { name: /share/i }));

      // Ensure the rejection path is the one under test, not the no-clipboard path.
      expect(writeText).toHaveBeenCalledTimes(1);
      await waitFor(() =>
        expect(screen.getByRole('status').textContent).toBe(appEn.placeDetail.copyFailed),
      );
      expect(screen.queryByText('Link copied to clipboard!')).toBeNull();
    });
  });

  describe('Share status (D45)', () => {
    it('announces the result, keeps the button named Share, and restarts the timer', async () => {
      vi.useFakeTimers();
      try {
        Object.defineProperty(navigator, 'clipboard', {
          value: { writeText: vi.fn().mockResolvedValue(undefined) },
          configurable: true,
        });
        const { unmount } = renderPage();
        const button = screen.getByRole('button', { name: 'Share' });
        const status = screen.getByRole('status');
        expect(status.getAttribute('aria-live')).toBe('polite');

        await act(async () => fireEvent.click(button));
        expect(status.textContent).toBe(appEn.placeDetail.copied);
        expect(screen.getByRole('button', { name: 'Share' })).toBe(button);

        act(() => vi.advanceTimersByTime(1500));
        await act(async () => fireEvent.click(button));
        act(() => vi.advanceTimersByTime(1500));
        expect(status.textContent).toBe(appEn.placeDetail.copied);
        act(() => vi.advanceTimersByTime(500));
        expect(status.textContent).toBe('');

        await act(async () => fireEvent.click(button));
        unmount();
        expect(vi.getTimerCount()).toBe(0);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('Characterization: photo boundaries', () => {
    it('wraps from the first photo to the last with Previous and from the last to the first with Next', async () => {
      const user = userEvent.setup();
      const multiPhotos = [
        'https://res.cloudinary.com/daqze8ogx/image/upload/v1/photo1.webp',
        'https://res.cloudinary.com/daqze8ogx/image/upload/v1/photo2.webp',
        'https://res.cloudinary.com/daqze8ogx/image/upload/v1/photo3.webp',
      ];
      renderPage({ photos: multiPhotos });

      // Previous from index 0 wraps to the last photo.
      await user.click(screen.getByLabelText('Previous photo'));
      expect(
        screen.getByAltText('Tatsuya Bookstore Cafe - photo 3').getAttribute('src'),
      ).toBe(multiPhotos[2]);
      expect(screen.getByText('3 of 3')).toBeDefined();

      // Next from the last photo wraps back to the first.
      await user.click(screen.getByLabelText('Next photo'));
      expect(
        screen.getByAltText('Tatsuya Bookstore Cafe - photo 1').getAttribute('src'),
      ).toBe(multiPhotos[0]);
      expect(screen.getByText('1 of 3')).toBeDefined();
    });
  });

  describe('Characterization: View on Map callback vs navigation', () => {
    it('calls onViewOnMap with the place and does not navigate when provided', async () => {
      const user = userEvent.setup();
      const onViewOnMap = vi.fn();
      renderPage({ onViewOnMap });

      await user.click(screen.getAllByRole('button', { name: /view on map/i })[0]!);

      expect(onViewOnMap).toHaveBeenCalledWith(mockPlace);
      expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('navigates to /map with the place id when onViewOnMap is not provided', async () => {
      const user = userEvent.setup();
      renderPage();

      await user.click(screen.getAllByRole('button', { name: /view on map/i })[0]!);

      expect(mockNavigate).toHaveBeenCalledWith({
        to: '/map',
        search: { place: mockPlace.id },
      });
      expect(mockNavigate).toHaveBeenCalledTimes(1);
    });
  });

  describe('Characterization: Add to Plan across both CTAs', () => {
    it('calls onAddToPlan once and marks both CTAs as added', async () => {
      const user = userEvent.setup();
      const onAddToPlan = vi.fn();
      renderPage({ onAddToPlan });

      const planButtons = screen.getAllByRole('button', { name: /add to plan/i });
      expect(planButtons).toHaveLength(2);

      await user.click(planButtons[0]!);

      expect(onAddToPlan).toHaveBeenCalledTimes(1);
      expect(onAddToPlan).toHaveBeenCalledWith(mockPlace);
      expect(screen.getAllByText('Added to Plan')).toHaveLength(2);
    });
  });

  describe('Characterization: rating hover preview (class-coupled)', () => {
    it('previews the hovered rating and commits the clicked rating', async () => {
      const user = userEvent.setup();
      renderPage();

      const starButtons = screen.getAllByRole('button', { name: /rate \d stars/i });
      const star4 = starButtons[3]!;

      await user.hover(star4);

      // Class-coupled: filled stars carry `fill-rating` on the icon.
      const hoveredStars = screen.getAllByRole('button', { name: /rate \d stars/i });
      for (let i = 0; i < 4; i += 1) {
        expect(hoveredStars[i]!.querySelector('svg')?.getAttribute('class')).toContain(
          'fill-rating',
        );
      }
      expect(
        hoveredStars[4]!.querySelector('svg')?.getAttribute('class'),
      ).not.toContain('fill-rating');

      await user.unhover(star4);

      // After leaving, no star is filled until a rating is committed.
      const clearedStars = screen.getAllByRole('button', { name: /rate \d stars/i });
      for (const star of clearedStars) {
        expect(star.querySelector('svg')?.getAttribute('class')).not.toContain(
          'fill-rating',
        );
      }

      await user.click(clearedStars[2]!);

      expect(screen.getByText('Thank you for your rating! (3/5)')).toBeDefined();
    });
  });

  describe('Characterization: 24 hours venue', () => {
    // The `card.open24Hours` translation renders as "24 hours"; the badge
    // replaces the raw hours string when either 24-hour check is true.
    it('shows the 24 hours badge when is24Hours is true', () => {
      renderPage({ place: { ...mockPlace, is24Hours: true, hours: undefined } });

      expect(screen.getByText('24 hours')).toBeDefined();
    });

    it('shows the 24 hours badge when hours is the lowercase "24 hours"', () => {
      renderPage({ place: { ...mockPlace, is24Hours: false, hours: '24 hours' } });

      expect(screen.getByText('24 hours')).toBeDefined();
    });
  });

  describe('Characterization: 24 hours venue (T14)', () => {
    it('matches "24 HOURS" case-insensitively and shows the badge instead of the raw text', () => {
      renderPage({ place: { ...mockPlace, is24Hours: false, hours: '24 HOURS' } });

      expect(screen.getByText(appEn.card.open24Hours)).toBeDefined();
      expect(screen.queryByText('24 HOURS')).toBeNull();
    });

    it('shows no 24 hours badge for ordinary opening hours', () => {
      renderPage({ place: { ...mockPlace, is24Hours: false } });

      expect(screen.queryByText(appEn.card.open24Hours)).toBeNull();
    });

    it('shows a dash in the Hours block when hours is undefined', () => {
      renderPage({ place: { ...mockPlace, is24Hours: false, hours: undefined } });

      const hoursBlock = screen.getByText(appEn.placeDetail.hours).parentElement as HTMLElement;
      expect(within(hoursBlock).getByText('-')).toBeDefined();
    });
  });

  describe('Characterization: mobile CTA bar', () => {
    it('renders its own View on Map and Add to Plan controls inside the mobile CTA bar', () => {
      renderPage();

      const bar = document.querySelector('[data-slot="mobile-cta-bar"]');
      expect(bar).not.toBeNull();

      const mobile = within(bar as HTMLElement);
      expect(mobile.getByRole('button', { name: /view on map/i })).toBeDefined();
      expect(mobile.getByRole('button', { name: /add to plan/i })).toBeDefined();
    });
  });

  describe('share without a clipboard API characterization (T15)', () => {
    it('shows copy-failed feedback because nothing was copied', async () => {
      const user = userEvent.setup();
      // Defined after setup(), which installs its own clipboard stub.
      Object.defineProperty(navigator, 'clipboard', {
        value: undefined,
        configurable: true,
      });
      renderPage();

      await user.click(screen.getByRole('button', { name: /share/i }));

      await waitFor(() =>
        expect(screen.getByRole('status').textContent).toBe(appEn.placeDetail.copyFailed),
      );
      expect(screen.queryByText('Link copied to clipboard!')).toBeNull();
    });
  });
});

describe('PlaceDetailPage price level characterization (T15)', () => {
  beforeEach(() => {
    localStorage.setItem('tvna-language', 'en');
  });

  it('PD2: shows the English description for each price level', () => {
    const descriptions = [
      ['$', 'Budget friendly ($)'],
      ['$$', 'Moderate ($$)'],
      ['$$$', 'Upscale ($$$)'],
      ['$$$$', 'Luxury ($$$$)'],
    ] as const;

    for (const [priceLevel, description] of descriptions) {
      const { unmount } = renderPage({ place: { ...mockPlace, priceLevel } });
      expect(screen.getByText(description)).toBeDefined();
      unmount();
    }
  });

  it('PD3: shows the Khmer description for each price level', () => {
    localStorage.setItem('tvna-language', 'km');
    const descriptions = [
      ['$', 'តម្លៃសមរម្យ ($)'],
      ['$$', 'តម្លៃមធ្យម ($$)'],
      ['$$$', 'តម្លៃខ្ពស់ ($$$)'],
      ['$$$$', 'ប្រណីត ($$$$)'],
    ] as const;

    for (const [priceLevel, description] of descriptions) {
      const { unmount } = renderPage({ place: { ...mockPlace, priceLevel } });
      expect(screen.getByText(description)).toBeDefined();
      unmount();
    }
  });
});
