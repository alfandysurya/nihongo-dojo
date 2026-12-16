import 'fake-indexeddb/auto'

// jsdom has no scrollIntoView (the Learn path scrolls to the next lesson on open).
if (typeof Element !== 'undefined' && !Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};
