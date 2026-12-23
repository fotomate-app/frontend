import { preventScrollChaining } from './prevent-scroll-chaining';

it('stops scroll chaining on a div until its signal is aborted', () => {
  const container = document.createElement('div');
  const controller = new AbortController();
  preventScrollChaining(container, controller.signal);

  const move = () => {
    const event = new Event('touchmove', { cancelable: true });
    Object.defineProperty(event, 'touches', { value: [{ clientY: 100 }] });
    container.dispatchEvent(event);
    return event.defaultPrevented;
  };

  expect(move()).toBe(true);
  controller.abort();
  expect(move()).toBe(false);
});
