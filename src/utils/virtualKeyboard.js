/**
 * Props that hand a text field over to the in-app keyboard instead of the phone's own.
 * inputMode "none" stops the phone keyboard opening, and data-vk tells <VirtualKeyboard />
 * to appear when the field is focused.
 *
 *   <input {...vkField} />                 Enter closes the keyboard
 *   <input {...vkField} data-vk-enter="submit" />   Enter submits the form and stays open
 */
export const vkField = { inputMode: 'none', 'data-vk': 'true' };

/** Same as vkField, but the return key submits the surrounding form (used by the quick add line). */
export const vkSubmitField = { ...vkField, 'data-vk-enter': 'submit' };

/** True for any element the in-app keyboard should serve. */
export const isVkField = (element) => Boolean(element?.matches?.('[data-vk]'));
