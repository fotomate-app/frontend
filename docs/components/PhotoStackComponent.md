# Photo Stack Component

An Angular standalone component that displays a swipeable stack of photos.

The current photo is shown at the center, with its neighbors partially visible behind it on each side.

The user swipes horizontally to move through the photos.

## Specs

- The current photo is displayed at full size and opacity.
- The previous and next photos are rendered behind it, scaled down to 90%, rotated ±15°, offset sideways, and faded to 30% opacity.
- Photos further away are not rendered until they get to that reach.
- At the first photo there is no previous card, and at the last there is no next card.
- A swipe past the threshold (25% of the card width) moves to the adjacent photo. A shorter swipe snaps back.
- While dragging, the current card follows the pointer and tilts slightly in the drag direction.
- Swiping toward a direction with no photo applies drag resistance.
- Only photos within two positions of the current one are rendered, and they are lazy-loaded.
- Touch devices keep native vertical scrolling while horizontal swipes are captured by the component.
- For mouse and trackpad devices, swipes are possible by click and drag gestures

## Layout

- The card has a fixed 2:3 aspect ratio, 240 to 360 px wide, and scales with its container.
- The corner radius is proportional to the card width (10%).
- Side cards extend beyond the current card, so the parent must not clip overflow and must leave horizontal room for them.

## Inputs and Outputs

| Input          | Type       | Default  | Description                                                                                                          |
|----------------|------------|----------|----------------------------------------------------------------------------------------------------------------------|
| `images`       | `string[]` | required | Ordered array of image URLs.                                                                                         |
| `showPrevious` | `boolean`  | `true`   | Whether to display the previous card. <br/> Set it to `false` on narrow screens to give the current photo more room. |

| Model              | Type     | Description                                                                                                                                 |
| ------------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `currentCardIndex` | `number` | Index, in `images`, of the current card's image. <br/> Supports two-way binding: set it to change the displayed photo; it updates on swipe. |

### Index binding

- Use `(currentCardIndexChange)` output to listen to the current index changes.
- Use `[currentIndex]` to set the current index value.
- Use `[(currentIndex)]` for a synced behavior.

### Edge cases

- If the provided index is out range, the component displays the last image of the images array.
- If the provided images array is empty, the component displays a placeholder.
