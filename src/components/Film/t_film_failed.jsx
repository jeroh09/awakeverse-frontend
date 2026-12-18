import React from 'react';
import { render, screen, fireEvent, renderHook, act, waitFor } from '@testing-library/react';
import Storyboard, { arValueOf } from './Storyboard';
import useFilmJob, { failureOf, keepOnFailure } from './useFilmJob';
import * as api from './filmApi';

jest.mock('./filmApi');   // every film API call is a mock here

const LEN_1080 = 'This film has 60 seconds of clips. At 1080 the studio machine makes films of up to 45 seconds for now: make it at 720, or shorten it.';
const LEN_720 = 'This film has 150 seconds of clips. The studio machine makes films of up to 120 seconds for now: shorten the film and make it again.';

describe('failureOf / keepOnFailure', () => {
  test('null unless failed; scenes stage vs film stage', () => {
    expect(failureOf({ status: 'complete', error: 'x' })).toBeNull();
    const atCast = { stage: 'plan', inReview: false, making: null, scenes: [] };
    expect(failureOf({ status: 'failed', error: 'boom', kept: atCast }).scenes).toBe(true);
    const shooting = { stage: 'pictures', making: 'shooting', scenes: [{ index: 1, url: 'p' }] };
    expect(failureOf({ status: 'failed', error: 'boom', kept: shooting }).scenes).toBe(false);
    expect(failureOf({ status: 'failed', error: 'boom' }).scenes).toBe(false);   // no record: today's film
  });
  test('message in full, refund line, length stops', () => {
    const long = 'A'.repeat(300);
    const f = failureOf({ status: 'failed', error: long, refunded: true });
    expect(f.message).toBe(long); expect(f.refunded).toBe(true); expect(f.length).toBeNull();
    expect(failureOf({ status: 'failed', error: LEN_1080 }).length).toEqual({ seconds: 45, at1080: true });
    expect(failureOf({ status: 'failed', error: LEN_720 }).length).toEqual({ seconds: 120, at1080: false });
    expect(failureOf({ status: 'failed', error: '', record: { error: 'from the record' } }).message).toBe('from the record');
  });
  test('keeps the scenes seen before when the failed answer has fewer pictures', () => {
    const kept = { scenes: [{ index: 1, url: 'a' }, { index: 2, url: 'b' }], making: 'shooting' };
    const seen = { stage: 'failed', scenes: [{ index: 1, url: null }], error: 'e', making: null };
    const v = keepOnFailure(seen, kept);
    expect(v.scenes).toBe(kept.scenes); expect(v.making).toBeNull(); expect(v.error).toBe('e');
  });
});

describe('square tiles', () => {
  test('1:1 in any spelling is square', () => {
    ['1:1', '1/1', '1x1', ' 1 : 1 ', 'square'].forEach(a => expect(arValueOf(a)).toBe('1 / 1'));
    expect(arValueOf('9:16')).toBe('9 / 16'); expect(arValueOf('weird')).toBe('16 / 9');
  });
});

const cast = { Ava: { plate_url: 'ava.png' }, Ben: { plate_url: 'ben.png' } };
const scenes = [{ index: 1, url: 's1.png' }, { index: 2, url: 's2.png' }, { index: 3, url: null }];

describe('the failed card', () => {
  test('says why in full, keeps the cast and scenes, and its buttons work', () => {
    const onTryAgain = jest.fn(), onChangeFilm = jest.fn();
    const failure = failureOf({ status: 'failed', error: 'The planner could not place scene 2.', kept: { stage: 'plan', scenes: [] } });
    const { container } = render(<Storyboard stageState="failed" failure={failure} cast={cast} scenes={scenes}
      aspectRatio="1:1" onTryAgain={onTryAgain} onChangeFilm={onChangeFilm} />);
    expect(screen.getByRole('heading', { name: 'We couldn’t draw the scenes' })).toBeTruthy();
    expect(screen.getByText('The planner could not place scene 2.')).toBeTruthy();
    expect(screen.getByText('Your credits have been returned.')).toBeTruthy();
    expect(screen.getByAltText('Ava')).toBeTruthy();
    expect(container.querySelectorAll('.film-failkept .film-scene').length).toBe(2);
    expect(container.querySelector('.film-failkept .film-grid').style.getPropertyValue('--film-card-ar')).toBe('1 / 1');
    expect(screen.queryByText('No shots yet')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' })); expect(onTryAgain).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Change the film' })); expect(onChangeFilm).toHaveBeenCalled();
  });
  test('a length stop at 1080 offers 720 or shorter; past the scenes it says film', () => {
    const on720 = jest.fn(), onShorten = jest.fn();
    const failure = failureOf({ status: 'failed', error: LEN_1080, kept: { making: 'shooting', scenes } });
    render(<Storyboard stageState="failed" failure={failure} onMakeAt720={on720} onShorten={onShorten} onTryAgain={() => {}} />);
    expect(screen.getByRole('heading', { name: 'We couldn’t make the film' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Make it at 720' })); expect(on720).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Shorten it' })); expect(onShorten).toHaveBeenCalled();
  });
  test('a length stop at 720 offers only Shorten it; a page timeout makes no refund promise', () => {
    const failure = failureOf({ status: 'failed', error: LEN_720, refunded: false });
    render(<Storyboard stageState="failed" failure={failure} onMakeAt720={() => {}} onChangeFilm={() => {}} />);
    expect(screen.queryByRole('button', { name: 'Make it at 720' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Shorten it' })).toBeTruthy();
    expect(screen.queryByText('Your credits have been returned.')).toBeNull();
  });
});

describe('useFilmJob on a failed job', () => {
  test('keeps the cast pictures from the answer before, and says why', async () => {
    api.filmApproveRender.mockResolvedValue({});
    api.filmGetJob.mockResolvedValue({ status: 'failed', progress: 0, error_message: LEN_1080,
      beats_manifest: { picture_first: { stage: 'failed', error: LEN_1080, scenes: [] } } });
    const { result, unmount } = renderHook(() => useFilmJob());
    act(() => result.current.adopt({ job_id: 14541, status: 'awaiting_review',
      beats_manifest: { phase: 'plate_review', review: { characters: cast }, picture_first: { stage: 'plan', scenes: [] } } }));
    expect(Object.keys(result.current.reviewCharacters)).toEqual(['Ava', 'Ben']);
    await act(async () => { await result.current.approveRender(); });
    await waitFor(() => expect(result.current.status).toBe('failed'));
    expect(result.current.stage).toBe('failed');
    expect(Object.keys(result.current.reviewCharacters || {})).toEqual(['Ava', 'Ben']);
    expect(result.current.failure).toMatchObject({ scenes: true, message: LEN_1080, refunded: true,
      length: { seconds: 45, at1080: true } });
    unmount();
  });
  test('a failed job opened again still says why', () => {
    const { result, unmount } = renderHook(() => useFilmJob());
    act(() => result.current.adopt({ job_id: 14462, status: 'failed', error_message: 'Refused: the box is down.',
      beats_manifest: { picture_first: { stage: 'failed', error: 'x', scenes: [] } } }));
    expect(result.current.failure.message).toBe('Refused: the box is down.');
    unmount();
  });
});
