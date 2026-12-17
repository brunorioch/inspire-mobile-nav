/* INSPIRE Mobile Nav
 * Opens/closes the overlay, locks scroll, and adds a submenu toggle button
 * next to items that have children. The toggle is a separate button, so
 * tapping a parent link still navigates to its page.
 *
 * Also handles keyboard accessibility while the overlay is open: Escape
 * closes it and returns focus to the hamburger toggle, and Tab/Shift+Tab
 * are trapped inside the menu so focus can't land on the hidden page
 * content behind it.
 *
 * The overlay always starts closed, including when a page is restored with
 * the Back button after being left with the menu open.
 *
 * The checkbox toggle is exposed as a "Menu" switch (on when the menu is
 * open), and Enter works as well as Space.
 *
 * Plain JavaScript, no jQuery. Text for screen readers comes from
 * window.imnI18n, printed by the plugin so it can be translated.
 */
(function () {
	'use strict';

	var i18n = window.imnI18n || {};
	var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';
	var SLIDE_MS = 200;
	var submenuCount = 0;

	function reducedMotion() {
		return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
	}

	// Same test as jQuery's :visible: the element takes up space on the page.
	function isVisible(el) {
		return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
	}

	function focusableIn(context) {
		return Array.prototype.filter.call(context.querySelectorAll(FOCUSABLE), isVisible);
	}

	function childOf(parent, className) {
		for (var i = 0; i < parent.children.length; i++) {
			if (parent.children[i].classList.contains(className)) {
				return parent.children[i];
			}
		}
		return null;
	}

	function childLink(parent) {
		for (var i = 0; i < parent.children.length; i++) {
			if (parent.children[i].tagName === 'A') {
				return parent.children[i];
			}
		}
		return null;
	}

	function iconSvg(style) {
		if (style === 'chevron') {
			return (
				'<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false">' +
				'<polyline points="5,8 10,13 15,8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
				'</svg>'
			);
		}
		// plus / minus
		return (
			'<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false">' +
			'<line x1="3" y1="10" x2="17" y2="10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
			'<line class="imn-vertical" x1="10" y1="3" x2="10" y2="17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
			'</svg>'
		);
	}

	// "About submenu": names the section the button opens. aria-expanded
	// tells screen readers whether it is open, so the name stays the same.
	function submenuLabel(linkText) {
		var template = i18n.submenu || '%s submenu';
		var text = (linkText || '').replace(/\s+/g, ' ').trim();
		return text ? template.replace('%s', text) : (i18n.submenuFallback || 'Submenu');
	}

	// Open or close a submenu with a short height animation (none if the
	// visitor prefers reduced motion). display:block is set explicitly
	// because many themes hide .sub-menu in their own CSS.
	function slideSubmenu(sub, open) {
		if (sub.imnAnimation) {
			sub.imnAnimation.cancel();
			sub.imnAnimation = null;
			sub.style.overflow = '';
		}

		if (reducedMotion() || typeof sub.animate !== 'function') {
			sub.style.display = open ? 'block' : 'none';
			return;
		}

		if (open) {
			sub.style.display = 'block';
		}
		var height = sub.scrollHeight + 'px';
		sub.style.overflow = 'hidden';
		var animation = sub.animate(
			open ? [{ height: '0px' }, { height: height }] : [{ height: height }, { height: '0px' }],
			{ duration: SLIDE_MS, easing: 'ease' }
		);
		sub.imnAnimation = animation;
		animation.onfinish = function () {
			sub.imnAnimation = null;
			sub.style.overflow = '';
			if (!open) {
				sub.style.display = 'none';
			}
		};
	}

	function initNav(wrap) {
		if (wrap.getAttribute('data-imn-ready')) {
			return;
		}
		wrap.setAttribute('data-imn-ready', '1');

		var toggle = wrap.querySelector('.imn-toggle');
		var overlay = wrap.querySelector('.imn-overlay');
		if (!toggle || !overlay) {
			return;
		}
		var iconStyle = wrap.getAttribute('data-icon') || 'plusminus';

		function isOpen() {
			return toggle.checked;
		}

		function closeMenu() {
			toggle.checked = false;
			document.documentElement.classList.remove('imn-open');
		}

		// Space toggles the switch natively; let Enter open and close it too.
		toggle.addEventListener('keydown', function (e) {
			if (e.key === 'Enter' || e.keyCode === 13) {
				e.preventDefault();
				toggle.click();
			}
		});

		// Always start closed. Some browsers restore a ticked checkbox on
		// reload or from the back/forward cache without firing "change",
		// which would show the overlay open without its scroll lock.
		closeMenu();
		window.addEventListener('pageshow', function (e) {
			if (e.persisted) {
				closeMenu();
			}
		});

		// Reflect open/closed state on <html> for scroll-lock, and move
		// focus into the overlay when it opens.
		toggle.addEventListener('change', function () {
			var open = toggle.checked;
			document.documentElement.classList.toggle('imn-open', open);
			if (open) {
				var first = focusableIn(overlay)[0];
				if (first) {
					first.focus();
				}
			}
		});

		wrap.addEventListener('click', function (e) {
			var target = e.target;
			if (!target || !target.closest) {
				return;
			}

			// Toggle a submenu open/closed.
			var button = target.closest('.imn-indicator');
			if (button && wrap.contains(button)) {
				e.preventDefault();
				e.stopPropagation();
				var li = button.closest('.menu-item-has-children');
				var sub = li ? childOf(li, 'sub-menu') : null;
				if (!li || !sub) {
					return;
				}
				var opening = !li.classList.contains('is-open');
				li.classList.toggle('is-open', opening);
				button.setAttribute('aria-expanded', opening ? 'true' : 'false');
				slideSubmenu(sub, opening);
				return;
			}

			// Close the overlay when a real menu link is clicked.
			var link = target.closest('.imn-menu a');
			if (link && wrap.contains(link)) {
				closeMenu();
			}
		});

		// Escape closes the menu and returns focus to the toggle; Tab
		// and Shift+Tab are trapped within the wrapper while it's open.
		wrap.addEventListener('keydown', function (e) {
			if (!isOpen()) {
				return;
			}

			if (e.key === 'Escape' || e.keyCode === 27) {
				closeMenu();
				toggle.focus();
				return;
			}

			if (e.key !== 'Tab' && e.keyCode !== 9) {
				return;
			}

			var focusable = focusableIn(wrap);
			if (!focusable.length) {
				return;
			}
			var first = focusable[0];
			var last = focusable[focusable.length - 1];

			if (e.shiftKey && document.activeElement === first) {
				e.preventDefault();
				last.focus();
			} else if (!e.shiftKey && document.activeElement === last) {
				e.preventDefault();
				first.focus();
			}
		});

		// Build a toggle button next to each parent item.
		var parents = wrap.querySelectorAll('.imn-menu .menu-item-has-children');
		Array.prototype.forEach.call(parents, function (li) {
			if (childOf(li, 'imn-indicator')) {
				return; // already processed
			}
			var sub = childOf(li, 'sub-menu');
			var link = childLink(li);
			if (!sub) {
				return;
			}
			sub.style.display = 'none';
			if (!sub.id) {
				submenuCount++;
				sub.id = 'imn-submenu-' + submenuCount;
			}

			var button = document.createElement('button');
			button.type = 'button';
			button.className = 'imn-indicator';
			button.setAttribute('aria-expanded', 'false');
			button.setAttribute('aria-controls', sub.id);
			button.setAttribute('aria-label', submenuLabel(link ? link.textContent : ''));
			button.innerHTML = iconSvg(iconStyle);

			// Insert right after the parent link.
			if (link) {
				link.insertAdjacentElement('afterend', button);
			} else {
				li.insertBefore(button, sub);
			}
		});
	}

	function init() {
		Array.prototype.forEach.call(document.querySelectorAll('.imn'), initNav);
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init);
	} else {
		init();
	}
})();
