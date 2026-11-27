/*
 * 로그인 없는 댓글 폼 (_includes/comments-providers/email-form.html)
 * - 댓글은 FormSubmit AJAX API로 블로그 주인 이메일에 전송된다. 페이지에 저장/표시하지 않는다.
 * - 입력한 이름은 localStorage 에 저장해 두고 다음 방문 때 미리 채운다.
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
      /* 저장소를 쓸 수 없는 환경(사생활 보호 모드 등)에서는 저장만 건너뛴다. */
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

  function setBusy(busy) {
    submitButton.disabled = busy;
    submitButton.textContent = busy ? '전송 중...' : submitLabel;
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

    var name = nameInput.value.trim();
    var message = messageInput.value.trim();

    if (!message) {
      showNotice('댓글 내용을 입력해 주세요.', 'error');
      messageInput.focus();
      return;
    }
    if (!name) {
      showNotice('이름을 입력해 주세요.', 'error');
      nameInput.focus();
      return;
    }

    saveName(name);

    function onSent() {
      messageInput.value = '';
      autoGrow();
      showNotice('댓글이 전달되었습니다. 감사합니다!', 'success');
    }

    /* 숨김 필드가 채워졌다면 봇으로 보고 보내지 않는다. */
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
        _subject: '[블로그 댓글] ' + pageTitle + ' - ' + name,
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
          console.warn('[mail-comment] 전송 실패:', error);
        }
        showNotice('전송에 실패했습니다. 잠시 후 다시 시도해 주세요.', 'error');
      });
  });
})();
