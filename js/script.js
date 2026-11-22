// Find the date inputs, button, and gallery on the page.
const startInput = document.getElementById('startDate');
const endInput = document.getElementById('endDate');
const getImagesButton = document.querySelector('.filters button');
const gallery = document.getElementById('gallery');
const imageModal = document.getElementById('imageModal');
const modalImage = document.getElementById('modalImage');
const modalTitle = document.getElementById('modalTitle');
const modalDate = document.getElementById('modalDate');
const modalExplanation = document.getElementById('modalExplanation');
const closeModalButton = document.querySelector('.modal-close');

const spaceFacts = [
  'Sunlight takes about 8 minutes and 20 seconds to reach Earth.',
  'A day on Venus lasts longer than its year.',
  "Jupiter's Great Red Spot is a giant storm that has lasted for centuries.",
  'The Moon moves about 3.8 centimeters farther from Earth each year.',
  'Mars is home to Olympus Mons, the tallest volcano in the solar system.',
  "Saturn's average density is lower than water's.",
  'The Sun contains about 99.8 percent of the solar system’s mass.',
  'Space is silent because sound needs a medium, such as air, to travel.'
];

const randomFact = spaceFacts[Math.floor(Math.random() * spaceFacts.length)];
document.getElementById('spaceFact').textContent = randomFact;

// Set up the date pickers with the valid NASA APOD date range.
setupDateInputs(startInput, endInput);

getImagesButton.addEventListener('click', getSpaceImages);
closeModalButton.addEventListener('click', () => imageModal.close());

// Close the modal when the user clicks its backdrop.
imageModal.addEventListener('click', event => {
  if (event.target === imageModal) {
    imageModal.close();
  }
});

async function getSpaceImages() {
  const startDate = startInput.value;
  const endDate = endInput.value;

  if (!startDate || !endDate) {
    showMessage('Please select both a start date and an end date.');
    return;
  }

  if (startDate > endDate) {
    showMessage('The start date must be before the end date.');
    return;
  }

  getImagesButton.disabled = true;
  showMessage('🔄 Loading space photos…');

  try {
    // Request APOD entries within the selected dates.
    const apiUrl = new URL(
      'https://science.nasa.gov/wp-json/wp/v2/apod-basic'
    );

    apiUrl.search = new URLSearchParams({
      date_from: startDate.replace(/-/g, '').slice(2),
      date_to: endDate.replace(/-/g, '').slice(2),
      per_page: 25
    });

    const response = await fetch(apiUrl);
    const data = await response.json();

    if (!response.ok) {
      const apiError = data.error && (data.error.message || data.error);
      throw new Error(apiError || 'NASA could not return the requested images.');
    }

    if (!Array.isArray(data)) {
      throw new Error('NASA returned an unexpected response.');
    }

    // Keep image entries with an image URL and video entries with a page URL.
    const galleryItems = data.filter(item =>
      (item.media_type === 'image' && (item.hdurl || item.url)) ||
      (item.media_type === 'video' && item.url)
    );
    galleryItems.sort((firstItem, secondItem) =>
      firstItem.date.localeCompare(secondItem.date)
    );

    if (galleryItems.length === 0) {
      showMessage('No space images or videos were found for this date range.');
      return;
    }

    const imageItems = galleryItems.filter(item => item.media_type === 'image');
    const imageUrls = new Set(imageItems.map(item => item.hdurl || item.url));
    if (imageItems.length > 1 && imageUrls.size === 1) {
      showMessage('NASA returned the same image for each date. Try another date range or check the APOD feed.');
      return;
    }

    gallery.replaceChildren(...galleryItems.map(createGalleryItem));
  } catch (error) {
    showMessage(`Unable to load space images: ${error.message}`);
  } finally {
    getImagesButton.disabled = false;
  }
}

function createGalleryItem(item) {
  const card = document.createElement('article');
  card.className = 'gallery-item';

  const title = document.createElement('h2');
  title.textContent = item.title || 'Untitled space image';

  const date = document.createElement('p');
  date.className = 'gallery-date';
  date.textContent = item.date;

  if (item.media_type === 'video') {
    const preview = document.createElement('div');
    preview.className = 'video-preview';
    preview.setAttribute('aria-hidden', 'true');

    const videoBadge = document.createElement('span');
    videoBadge.className = 'video-badge';
    videoBadge.textContent = 'VIDEO';

    const playIcon = document.createElement('span');
    playIcon.className = 'video-play';
    playIcon.textContent = '▶';
    preview.append(videoBadge, playIcon);

    const videoLink = document.createElement('a');
    videoLink.className = 'video-link';
    videoLink.href = item.url;
    videoLink.target = '_blank';
    videoLink.rel = 'noopener noreferrer';
    videoLink.textContent = 'Watch video on NASA';
    card.append(preview, title, date, videoLink);
    return card;
  }

  card.tabIndex = 0;
  card.setAttribute('role', 'button');
  card.setAttribute('aria-label', `View ${title.textContent} from ${item.date}`);
  card.addEventListener('click', () => openImageModal(item));
  card.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openImageModal(item);
    }
  });

  const image = document.createElement('img');
  image.src = item.hdurl || item.url;
  image.alt = item.title || 'Astronomy picture of the day';
  image.loading = 'lazy';

  card.append(image, title, date);
  return card;
}

function openImageModal(item) {
  modalImage.src = item.hdurl || item.url;
  modalImage.alt = item.title || 'Astronomy picture of the day';
  modalTitle.textContent = item.title || 'Untitled space image';
  modalDate.textContent = item.date;
  showExplanation(item.explanation);
  imageModal.showModal();
}

function showExplanation(explanation) {
  if (!explanation) {
    modalExplanation.textContent = 'No explanation is available for this image.';
    return;
  }

  const parsedExplanation = new DOMParser().parseFromString(explanation, 'text/html');
  modalExplanation.replaceChildren(
    ...Array.from(parsedExplanation.body.childNodes, copySafeExplanationNode)
  );
}

function copySafeExplanationNode(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    return document.createTextNode(node.textContent);
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return document.createDocumentFragment();
  }

  const tagName = node.tagName.toUpperCase();
  const allowedTags = ['A', 'B', 'BR', 'EM', 'I', 'P', 'STRONG'];

  if (!allowedTags.includes(tagName)) {
    const fragment = document.createDocumentFragment();
    node.childNodes.forEach(child => fragment.append(copySafeExplanationNode(child)));
    return fragment;
  }

  const safeElement = document.createElement(tagName.toLowerCase());

  if (tagName === 'A') {
    const href = node.getAttribute('href');
    if (href && /^https?:\/\//i.test(href)) {
      safeElement.href = href;
      safeElement.target = '_blank';
      safeElement.rel = 'noopener noreferrer';
    }
  }

  node.childNodes.forEach(child => safeElement.append(copySafeExplanationNode(child)));
  return safeElement;
}

function showMessage(message) {
  const status = document.createElement('p');
  status.className = 'placeholder';
  status.textContent = message;
  gallery.replaceChildren(status);
}
