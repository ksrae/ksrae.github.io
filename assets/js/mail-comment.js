/*
 * Login-free comment form (_includes/comments-providers/email-form.html)
 * - Comments are emailed to the blog owner via the FormSubmit AJAX API. Nothing is stored or shown on the page.
 * - The commenter's name is saved in localStorage and prefilled on the next visit.
 */
(function () {
  'use strict';

  var NAME_KEY = 'ksrae-blog:comment-name';
  var AVATAR_COLORS = ['#2f7f93', '#5a67d8', '#c05621', '#2f855a', '#b83280', '#6b46c1', '#2b6cb0', '#9c4221'];

  var form = document.getElementById('mail-comment-form');
  if (!form) {
    return;
  }

  var nameInput = form.querySelector('[name="name"]');
  var messageInput = form.querySelector('[name="message"]');
  var honeyInput = form.querySelector('[name="_honey"]');
  var submitButton = form.querySelector('button[type="submit"]');
  var notice = form.querySelector('.mail-comment__notice');
  var avatar = form.querySelector('.mail-comment__avatar');
  var submitLabel = submitButton.textContent;
  var defaultAvatar = avatar.innerHTML;

  function loadName() {
    try {
      return window.localStorage.getItem(NAME_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function saveName(name) {
    try {
      window.localStorage.setItem(NAME_KEY, name);
    } catch (e) {
      /* Storage may be unavailable (e.g. private browsing); just skip saving. */
    }
  }

  function renderAvatar() {
    var name = nameInput.value.trim();
    if (!name) {
      avatar.innerHTML = defaultAvatar;
      avatar.style.backgroundColor = '';
      return;
    }
    var hash = 0;
    for (var i = 0; i < name.length; i++) {
      hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
    }
    avatar.textContent = Array.from(name)[0].toUpperCase();
    avatar.style.backgroundColor = AVATAR_COLORS[hash % AVATAR_COLORS.length];
  }

  function showNotice(text, type) {
    notice.textContent = text;
    notice.className = 'mail-comment__notice mail-comment__notice--' + type;
    notice.hidden = false;
  }

  var sending = false;

  function setBusy(busy) {
    sending = busy;
    submitButton.disabled = busy;
    submitButton.textContent = busy ? 'Sending...' : submitLabel;
    form.classList.toggle('mail-comment__form--busy', busy);
  }

  function autoGrow() {
    messageInput.style.height = 'auto';
    messageInput.style.height = messageInput.scrollHeight + 2 + 'px';
  }

  nameInput.value = loadName();
  renderAvatar();
  nameInput.addEventListener('input', renderAvatar);
  messageInput.addEventListener('input', autoGrow);

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (sending) {
      return;
    }

    var name = nameInput.value.trim();
    var message = messageInput.value.trim();

    if (!message) {
      showNotice('Please write a comment.', 'error');
      messageInput.focus();
      return;
    }
    if (!name) {
      showNotice('Please enter your name.', 'error');
      nameInput.focus();
      return;
    }

    saveName(name);

    function onSent() {
      messageInput.value = '';
      autoGrow();
      showNotice('Thanks! Your comment has been sent.', 'success');
    }

    /* If the hidden honeypot field is filled in, treat it as a bot and don't send. */
    if (honeyInput && honeyInput.value) {
      onSent();
      return;
    }

    var pageTitle = form.getAttribute('data-page-title') || document.title;
    var pageUrl = window.location.origin + window.location.pathname;

    setBusy(true);
    notice.hidden = true;

    fetch(form.getAttribute('data-endpoint'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({
        _subject: '[Blog comment] ' + pageTitle + ' - ' + name,
        _template: 'table',
        _captcha: 'false',
        _url: pageUrl,
        name: name,
        comment: message,
        post: pageTitle,
        url: pageUrl
      })
    })
      .then(function (response) {
        return response.json().catch(function () {
          return {};
        }).then(function (data) {
          var ok = response.ok && (data.success === true || data.success === 'true');
          if (!ok) {
            throw new Error((data && data.message) || 'HTTP ' + response.status);
          }
        });
      })
      .then(function () {
        setBusy(false);
        onSent();
      })
      .catch(function (error) {
        setBusy(false);
        if (window.console) {
          console.warn('[mail-comment] send failed:', error);
        }
        showNotice('Sorry, your comment could not be sent. Please try again in a moment.', 'error');
      });
  });
})();
