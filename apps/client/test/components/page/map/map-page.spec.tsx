import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MapPage } from '@/components/page/map';
import { LanguageProvider } from '@/i18n';
import { fetchPlaceById } from '@/lib/places-api';
import type { Place } from '@repo/contracts';

vi.mock('@/lib/places-api', () => ({
  fetchPlaceById: vi.fn(),
}));

const mockedFetchPlaceById = vi.mocked(fetchPlaceById);

const place: Place = {
  id: 'coconut-park-cafe',
  name: 'Coconut Park Cafe',
  area: 'Chamkar Mon',
  province: 'Phnom Penh',
  category: 'Park & Cafe',
  categoryId: 'visit',
  image: 'https://example.com/cafe.webp',
  photos: [],
  is24Hours: false,
  isPartnered: true,
  lat: 11.553,
  lng: 104.92,
  tags: [],
};

function renderMapPage(placeId?: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <LanguageProvider>
      <QueryClientProvider client={queryClient}>
        <MapPage placeId={placeId} />
      </QueryClientProvider>
    </LanguageProvider>,
  );
}

describe('MapPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem('tvna-language', 'en');
  });

  it('shows the selected place, its coordinates and a directions link', async () => {
    mockedFetchPlaceById.mockResolvedValueOnce(place);
    renderMapPage(place.id);

    expect(await screen.findByText('Coconut Park Cafe')).toBeDefined();
    expect(screen.getByText(/Coordinates:/)).toBeDefined();

    const directions = screen.getByRole('link', { name: /get directions/i });
    expect(directions.getAttribute('href')).toContain(
      'destination=11.553%2C104.92',
    );

    await waitFor(() => {
      expect(mockedFetchPlaceById).toHaveBeenCalledWith(place.id);
    });
  });

  const googleMapsUrl = 'https://maps.app.goo.gl/AbC123';

  it('opens the saved Google Maps link in a new tab, beside the directions', async () => {
    mockedFetchPlaceById.mockResolvedValueOnce({ ...place, googleMapsUrl });
    renderMapPage(place.id);

    const link = await screen.findByRole('link', { name: 'Open in Google Maps' });
    expect(link.getAttribute('href')).toBe(googleMapsUrl);
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    expect(screen.getByRole('link', { name: /get directions/i })).toBeDefined();
  });

  it('keeps the Google Maps link for a place without coordinates', async () => {
    mockedFetchPlaceById.mockResolvedValueOnce({
      ...place,
      lat: null,
      lng: null,
      googleMapsUrl,
    });
    renderMapPage(place.id);

    expect(await screen.findByRole('link', { name: 'Open in Google Maps' })).toBeDefined();
    expect(screen.queryByRole('link', { name: /get directions/i })).toBeNull();
  });

  it('renders no empty controls row for a place with neither coordinates nor link', async () => {
    mockedFetchPlaceById.mockResolvedValueOnce({ ...place, lat: null, lng: null });
    renderMapPage(place.id);

    await screen.findByText('Coconut Park Cafe');
    const row = screen.getByTitle('Map').nextElementSibling!;
    expect(row.childElementCount).toBe(0);
  });

  it('has no Google Maps link for a place without one', async () => {
    mockedFetchPlaceById.mockResolvedValueOnce({ ...place, googleMapsUrl: null });
    renderMapPage(place.id);

    expect(await screen.findByText('Coconut Park Cafe')).toBeDefined();
    expect(screen.queryByRole('link', { name: 'Open in Google Maps' })).toBeNull();
  });

  it('shows the default map and hint when no place is selected', () => {
    renderMapPage();
    expect(screen.getByText(/pick a place from the list/i)).toBeDefined();
    expect(mockedFetchPlaceById).not.toHaveBeenCalled();
  });

  it('shows the existing error state when loading the selected place fails', async () => {
    mockedFetchPlaceById.mockRejectedValueOnce(new Error('network down'));
    renderMapPage('missing-place');

    expect(await screen.findByText('Could not load this place.')).toBeTruthy();
    expect(mockedFetchPlaceById).toHaveBeenCalledWith('missing-place');
  });
});
