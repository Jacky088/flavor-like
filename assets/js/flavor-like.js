/*! Flavor Like - v1.1.1
 *  https://github.com/Jacky088/flavor-like
 *  Jacky088 2026;
 */


/* ================== assets/js/src/tooltip.js =================== */


/**
 * Flavor Like Tooltip Plugin
 * 
 * @fileoverview Lightweight tooltip solution with dynamic content loading
 * @requires ES7 (ES2016) compatible browser
 * @author Flavor Like Team
 * @see https://github.com/Jacky088/flavor-like
 */
(function (window, document, undefined) {
  "use strict";

  // Store tooltip instances
  const tooltipInstances = new WeakMap();
  const tooltipInstancesById = {}; // For easier access by ID
  const activeTooltips = [];

  // Default options
  const defaults = {
    id: Date.now(),
    title: "",
    trigger: "hover",
    position: "top",
    class: "",
    theme: "light",
    size: "small",
    singleton: true,
    close_on_outside_click: true,
  };

  // Constants
  const SPACING = 13;
  const SHOW_DELAY = 100;
  const HIDE_DELAY = 100;

  // Helper: Get element position (viewport-relative for fixed positioning)
  const getOffset = (element) => {
    const rect = element.getBoundingClientRect();
    return {
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
    };
  };

  // Helper: Create loading spinner HTML
  const createSpinnerHTML = () => {
    return '<div class="ulf-loading-spinner"><div class="ulf-spinner-circle"></div><div class="ulf-spinner-circle"></div><div class="ulf-spinner-circle"></div></div>';
  };

  // Helper: Create tooltip element
  const createTooltipElement = (content, className, isLoading) => {
    const tooltip = document.createElement("div");
    tooltip.className = `ulf-tooltip ${className || ""}`;
    tooltip.setAttribute("role", "tooltip");

    // Ensure content is never empty to prevent glitch
    const contentHTML = isLoading ? createSpinnerHTML() : (content || "&nbsp;");
    tooltip.innerHTML = `<div class="ulf-arrow"></div><div class="ulf-content">${contentHTML}</div>`;
    return tooltip;
  };

  // Helper: Position tooltip
  const positionTooltip = (tooltip, reference, placement) => {
    // Force a reflow to ensure tooltip has proper dimensions
    void tooltip.offsetHeight;

    const refRect = getOffset(reference);
    const tooltipRect = tooltip.getBoundingClientRect();
    const arrow = tooltip.querySelector(".ulf-arrow");
    const viewport = {
      width: window.innerWidth,
      height: window.innerHeight,
    };

    const positions = {
      top: {
        top: refRect.top - tooltipRect.height - SPACING,
        left: refRect.left + refRect.width / 2 - tooltipRect.width / 2,
        arrow: "bottom",
      },
      bottom: {
        top: refRect.top + refRect.height + SPACING,
        left: refRect.left + refRect.width / 2 - tooltipRect.width / 2,
        arrow: "top",
      },
      left: {
        top: refRect.top + refRect.height / 2 - tooltipRect.height / 2,
        left: refRect.left - tooltipRect.width - SPACING,
        arrow: "right",
      },
      right: {
        top: refRect.top + refRect.height / 2 - tooltipRect.height / 2,
        left: refRect.left + refRect.width + SPACING,
        arrow: "left",
      },
    };

    const pos = positions[placement] || positions.top;

    // Keep tooltip in viewport
    if (pos.left < 10) pos.left = 10;
    if (pos.left + tooltipRect.width > viewport.width - 10) {
      pos.left = viewport.width - tooltipRect.width - 10;
    }
    if (pos.top < 10) pos.top = 10;
    if (pos.top + tooltipRect.height > viewport.height - 10) {
      pos.top = viewport.height - tooltipRect.height - 10;
    }

    // Use fixed positioning (viewport-relative) for consistent positioning
    tooltip.style.position = "fixed";
    tooltip.style.left = `${pos.left}px`;
    tooltip.style.top = `${pos.top}px`;

    if (arrow) {
      arrow.className = `ulf-arrow ulf-arrow-${pos.arrow}`;
    }

    // Mark as positioned to show arrow
    tooltip.setAttribute("data-positioned", "true");
  };

  // Helper: Convert array-like to array
  const arrayFrom = Array.from || ((arr) => Array.prototype.slice.call(arr));

  // Main plugin
  function FlavorLikeTooltipPlugin(element, options) {
    // Handle multiple elements
    if (element.length !== undefined && element.length > 1) {
      arrayFrom(element).forEach((el) => {
        new FlavorLikeTooltipPlugin(el, options);
      });
      return element;
    }

    if (!element) return false;

    // Merge options
    options = Object.assign({}, defaults, options || {});

    // Get title from attribute or hidden content element
    if (!options.title) {
      // Check for hidden content element (for dynamic content like likers)
      const hiddenContent = element.querySelector('[data-tooltip-content]');
      if (hiddenContent) {
        const tooltipState = hiddenContent.getAttribute('data-tooltip-state');
        if (tooltipState === 'ready') {
          options.title = hiddenContent.innerHTML.trim();
        }
      }

      // Fallback to title attribute
      if (!options.title) {
        const titleAttr = element.getAttribute("title");
        if (titleAttr) {
          options.title = titleAttr;
          element.removeAttribute("title");
        }
      }
    }

    // Destroy existing
    const existing = tooltipInstances.get(element);
    if (existing) {
      existing.destroy();
    }

    let tooltip = null;
    let showTimeout = null;
    let hideTimeout = null;
    let isLoading = false;
    let scrollHandler = null;
    let scrollHandlerOptions = null;
    let outsideHandler = null; // Store for cleanup
    let isHovering = false; // Track if user is currently hovering

    const show = (showLoading) => {
      // If showing loading, always show even if tooltip exists
      if (tooltip && tooltip.parentNode && !showLoading) return;

      // Hide others if singleton
      if (options.singleton !== false) {
        activeTooltips.forEach((t) => {
          if (t && t.hide && t.element !== element) t.hide();
        });
      }

      // Create or update tooltip
      let className = `ulf-${options.theme || "light"}-theme ulf-${options.size || "small"}`;
      if (options.class) className += ` ${options.class}`;

      // Get reference element for positioning
      let reference = element;
      if (options.child) {
        const childEl = element.querySelector(options.child);
        if (childEl) reference = childEl;
      }

      if (!tooltip || !tooltip.parentNode || showLoading) {
        if (tooltip && tooltip.parentNode) {
          tooltip.remove();
        }
        isLoading = showLoading === true;
        tooltip = createTooltipElement(
          options.title || "",
          className,
          isLoading
        );
        document.body.appendChild(tooltip);
        // Position after a brief delay to ensure dimensions are calculated
        requestAnimationFrame(() => {
          if (tooltip && tooltip.parentNode) {
            positionTooltip(tooltip, reference, options.position || "top");
          }
        });
      } else {
        // Update existing tooltip content
        const contentEl = tooltip.querySelector(".ulf-content");
        if (contentEl) {
          isLoading = showLoading === true;
          contentEl.innerHTML = isLoading
            ? createSpinnerHTML()
            : (options.title || "&nbsp;");
        }
        // Reposition after content update (with delay for dimension calculation)
        requestAnimationFrame(() => {
          if (tooltip && tooltip.parentNode) {
            positionTooltip(tooltip, reference, options.position || "top");
          }
        });
      }

      // Add hover handlers to tooltip if trigger is hover
      if (options.trigger === "hover" || !options.trigger) {
        tooltip.addEventListener("mouseenter", () => {
          clearTimeout(hideTimeout);
        });
        tooltip.addEventListener("mouseleave", handleHide);
      }

      // Add scroll listener to hide tooltip on scroll (standard behavior)
      // This prevents tooltip from appearing to "move" when scrolling
      // Most tooltip libraries (Tippy.js, Popper.js) hide tooltips on scroll
      if (!scrollHandler) {
        scrollHandler = () => {
          if (tooltip && tooltip.parentNode) {
            hide();
          }
        };
        // Use capture phase and passive for better performance
        scrollHandlerOptions = { capture: true, passive: true };
        window.addEventListener("scroll", scrollHandler, scrollHandlerOptions);
      }

      // Add to active
      const isInActive = activeTooltips.some((t) => t.element === element);
      if (!isInActive) {
        activeTooltips.push({ element, hide });
      }

      // Set ID for accessibility
      const id = `ulp-dom-${options.id}`;
      tooltip.setAttribute("id", id);
      element.setAttribute("aria-describedby", id);

      // Trigger event
      const event = new CustomEvent("ulf-show", {
        bubbles: true,
        detail: { tooltip },
      });
      element.dispatchEvent(event);
    };

    // Helper: Get or create hidden content element
    const getTooltipContentElement = () => {
      let hiddenContent = element.querySelector('[data-tooltip-content]');
      if (!hiddenContent) {
        hiddenContent = document.createElement("div");
        hiddenContent.setAttribute('data-tooltip-content', '');
        hiddenContent.style.display = 'none';
        element.appendChild(hiddenContent);
      }
      return hiddenContent;
    };

    // Helper: Set tooltip state
    const setTooltipState = (state) => {
      const hiddenContent = getTooltipContentElement();
      hiddenContent.setAttribute('data-tooltip-state', state);
    };

    // Helper: Get tooltip state
    const getTooltipState = () => {
      const hiddenContent = element.querySelector('[data-tooltip-content]');
      return hiddenContent ? hiddenContent.getAttribute('data-tooltip-state') : null;
    };

    const updateContent = (content) => {
      // Update options.title to keep it in sync
      options.title = content || "";

      // Update hidden content element (for dynamic content)
      const hiddenContent = getTooltipContentElement();
      hiddenContent.innerHTML = content || "";

      // Set state: 'ready' if has content, 'empty' if no content
      const hasContent = content && content.trim().length > 0;
      setTooltipState(hasContent ? 'ready' : 'empty');

      // If content is empty, hide tooltip immediately (don't show empty tooltip)
      if (!hasContent) {
        if (tooltip && tooltip.parentNode) {
          hide();
        }
        return;
      }

      // If tooltip is visible, update it immediately
      if (tooltip && tooltip.parentNode) {
        const contentEl = tooltip.querySelector(".ulf-content");
        if (contentEl) {
          contentEl.innerHTML = content;
          isLoading = false;
          // Reposition after content update
          const reference = options.child ? (element.querySelector(options.child) || element) : element;
          requestAnimationFrame(() => {
            if (tooltip && tooltip.parentNode) {
              positionTooltip(tooltip, reference, options.position || "top");
            }
          });
        }
      } else if (isHovering) {
        // Tooltip not visible but user is hovering - show it
        show(false);
      }
    };

    const hide = () => {
      if (!tooltip || !tooltip.parentNode) return;

      // Remove scroll listener when hiding
      if (scrollHandler && scrollHandlerOptions) {
        window.removeEventListener("scroll", scrollHandler, scrollHandlerOptions);
        scrollHandler = null;
        scrollHandlerOptions = null;
      }

      tooltip.remove();
      tooltip = null;
      isLoading = false;

      // Remove from active
      const index = activeTooltips.findIndex((t) => t.element === element);
      if (index > -1) {
        activeTooltips.splice(index, 1);
      }

      // Remove aria
      element.removeAttribute("aria-describedby");

      // Trigger event
      const event = new CustomEvent("ulf-hide", { bubbles: true });
      element.dispatchEvent(event);
    };

    // Helper: Get cached content from hidden element
    const getCachedContent = () => {
      const hiddenContent = element.querySelector('[data-tooltip-content]');
      return hiddenContent ? hiddenContent.innerHTML.trim() : '';
    };

    // Event handlers
    const handleShow = () => {
      clearTimeout(hideTimeout);
      isHovering = true;

      const tooltipState = getTooltipState();

      // Handle different states
      if (tooltipState === 'empty') return; // Don't show empty tooltip

      if (tooltipState === 'ready') {
        const cachedContent = getCachedContent();
        if (cachedContent) {
          options.title = cachedContent;
          showTimeout = setTimeout(show, SHOW_DELAY);
        } else {
          setTooltipState('empty'); // Content disappeared - mark as empty
        }
        return;
      }

      if (tooltipState === 'loading') {
        show(true);
        return;
      }

      // Not initialized - request data
      if (!tooltipState || tooltipState === '') {
        if (instance.requestData && instance.requestData()) {
          show(true);
        } else {
          setTooltipState('loading');
          show(true);
        }
        return;
      }

      // Fallback for static content
      if (options.showLoadingImmediately) {
        show(true);
      } else {
        showTimeout = setTimeout(show, SHOW_DELAY);
      }
    };

    const handleHide = () => {
      clearTimeout(showTimeout);
      isHovering = false;
      hideTimeout = setTimeout(hide, HIDE_DELAY);
    };

    // Setup events based on trigger
    if (options.trigger === "hover" || !options.trigger) {
      element.addEventListener("mouseenter", handleShow);
      element.addEventListener("mouseleave", handleHide);
    } else if (options.trigger === "click") {
      element.addEventListener("click", (e) => {
        e.preventDefault();
        if (tooltip && tooltip.parentNode) {
          hide();
        } else {
          show();
        }
      });
    }

    // Click outside handler
    if (options.close_on_outside_click !== false) {
      outsideHandler = (e) => {
        if (
          tooltip &&
          tooltip.parentNode &&
          !tooltip.contains(e.target) &&
          !element.contains(e.target)
        ) {
          hide();
        }
      };
      document.addEventListener("mousedown", outsideHandler);
    }

    // Store instance
    const instance = {
      show,
      showLoading: () => show(true),
      updateContent,
      hide,
      destroy: () => {
        hide();
        element.removeEventListener("mouseenter", handleShow);
        element.removeEventListener("mouseleave", handleHide);
        if (instance.contentUpdateHandler) {
          element.removeEventListener("tooltip-content-updated", instance.contentUpdateHandler);
        }
        if (scrollHandler && scrollHandlerOptions) {
          window.removeEventListener("scroll", scrollHandler, scrollHandlerOptions);
          scrollHandler = null;
          scrollHandlerOptions = null;
        }
        if (outsideHandler) {
          document.removeEventListener("mousedown", outsideHandler);
          outsideHandler = null;
        }
        if (showTimeout) {
          clearTimeout(showTimeout);
          showTimeout = null;
        }
        if (hideTimeout) {
          clearTimeout(hideTimeout);
          hideTimeout = null;
        }
        tooltipInstances.delete(element);
        if (options.id) delete tooltipInstancesById[options.id];
      },
    };

    tooltipInstances.set(element, instance);
    if (options.id) {
      tooltipInstancesById[options.id] = instance;
    }

    // Expose helper methods for external use
    instance.setLoadingState = () => {
      setTooltipState('loading');
    };

    // If tooltip is created with hover trigger, only auto-show when the user
    // is actually hovering the element at creation time (e.g. the tooltip was
    // bound while the mouse was already over it). Without this guard the
    // dataFetcher fires for every popover on page load, triggering eager
    // AJAX calls before any hover happens.
    if (!options.trigger || options.trigger === "hover") {
      setTimeout(() => {
        if (!element.matches(":hover")) {
          return;
        }
        const currentState = getTooltipState();
        if (!currentState || currentState === '') {
          handleShow(); // Will request data
        } else if (currentState === 'loading') {
          show(true);
        } else if (currentState === 'ready') {
          const cachedContent = getCachedContent();
          if (cachedContent) {
            options.title = cachedContent;
            showTimeout = setTimeout(show, SHOW_DELAY);
          }
        }
      }, 0);
    }

    // Request data from external source (e.g., AJAX)
    // This method checks state and triggers event or calls dataFetcher callback if provided
    instance.requestData = () => {
      const currentState = getTooltipState();

      // If already loaded (ready or empty), don't request again
      if (currentState === 'ready' || currentState === 'empty') {
        return false; // Data already available
      }

      // If already loading, don't request again
      if (currentState === 'loading') {
        return false; // Already requesting
      }

      // Set loading state
      setTooltipState('loading');

      // If dataFetcher callback is provided, use it directly
      if (typeof options.dataFetcher === 'function') {
        options.dataFetcher(element, options.id);
        return true;
      }

      // Fallback: trigger event for external handler (backward compatibility)
      setTimeout(() => {
        const event = new CustomEvent("tooltip-request-data", {
          bubbles: true,
          detail: { element, tooltipId: options.id }
        });
        element.dispatchEvent(event);
        document.dispatchEvent(event);
      }, 0);

      return true;
    };

    // Listen for content updates via custom event (optional, for external updates)
    const contentUpdateHandler = (e) => {
      const detail = e.detail || {};
      if (detail.element === element || (detail.target && element.contains(detail.target))) {
        updateContent(detail.content || "");
      }
    };
    element.addEventListener("tooltip-content-updated", contentUpdateHandler);
    instance.contentUpdateHandler = contentUpdateHandler;

    return element;
  }

  // Expose
  window.FlavorLikeTooltipPlugin = FlavorLikeTooltipPlugin;
  window.FlavorLikeTooltip = {
    visible: activeTooltips,
    defaults,
    getInstanceById: (id) => tooltipInstancesById[id],
    getInstanceByElement: (element) => tooltipInstances.get(element),
  };

  // Expose as jQuery plugin for backward compatibility (if jQuery is available)
  // This allows users' existing jQuery code to continue working
  // Example: $('.element').FlavorLikeTooltip({...})
  if (typeof jQuery !== 'undefined' && jQuery && jQuery.fn) {
    jQuery.fn.FlavorLikeTooltip = function (options) {
      return this.each(function () {
        new FlavorLikeTooltipPlugin(this, options);
      });
    };
  }
})(window, document);

/* ================== assets/js/src/notifications.js =================== */


/**
 * Flavor Like Notifications Plugin
 * 
 * @fileoverview Toast notification system for user feedback
 * @requires ES7 (ES2016) compatible browser
 * @author Flavor Like Team
 * @see https://github.com/Jacky088/flavor-like
 */
(function (window, document, undefined) {
  "use strict";

  // Create the defaults once
  const pluginName = "FlavorLikeNotifications";
  const defaults = {
    messageType: "success",
    messageText: "Hello World!",
    timeout: 8000,
    messageElement: "flavorlike-message",
    notifContainer: "flavorlike-notification",
    fadeOutClass: "flavorlike-message-fadeout"
  };

  // Constants
  const FADE_OUT_DURATION = 300; // Match CSS transition duration

  // Cache container instances to avoid repeated DOM queries
  const containerCache = new WeakMap();

  /**
   * Helper function to dispatch custom events
   * Optimized: avoid creating empty objects
   */
  const triggerEvent = (element, eventName, detail) => {
    if (!element) return;
    const event = new CustomEvent(eventName, {
      bubbles: true,
      cancelable: true,
      detail: detail || null
    });
    element.dispatchEvent(event);
  };

  /**
   * Helper function to fade out an element using CSS class
   * No inline styles - all handled by CSS
   * Optimized: use requestAnimationFrame for better timing
   */
  const fadeOut = (element, callback, instance) => {
    if (!element) return;

    // Use requestAnimationFrame to sync with CSS transition
    requestAnimationFrame(() => {
      element.classList.add(defaults.fadeOutClass);

      // Remove element after transition completes
      const timeoutId = setTimeout(() => {
        if (instance) instance.fadeTimeoutId = null;
        if (callback) {
          callback();
        }
      }, FADE_OUT_DURATION);
      if (instance) instance.fadeTimeoutId = timeoutId;
    });
  };

  /**
   * Helper to get or create notification container
   * Optimized: cache container lookup using WeakMap
   */
  const getOrCreateContainer = (parentElement, containerClass) => {
    // Check cache first
    let container = containerCache.get(parentElement);
    if (container && container.parentNode) {
      return container;
    }

    // Query DOM only if not cached
    container = parentElement.querySelector(`.${containerClass}`);
    if (!container) {
      container = document.createElement("div");
      container.className = containerClass;
      parentElement.appendChild(container);
    }

    // Cache the container
    containerCache.set(parentElement, container);
    return container;
  };

  // The actual plugin constructor
  function Plugin(element, options) {
    if (!element) {
      console.warn("FlavorLikeNotifications: element is required");
      return;
    }

    this.element = element;
    this.settings = Object.assign({}, defaults, options);
    this._defaults = defaults;
    this._name = pluginName;
    this.timeoutId = null;
    this.fadeTimeoutId = null; // Track fade timeout
    this.isRemoving = false;
    // Cache className to avoid template literal on each access
    this._messageClassName = null;

    this.init();
  }

  // Plugin prototype methods
  Plugin.prototype = {
    init() {
      // Create Message Wrapper
      this._createMessage();
      // Get or Create Notification Container
      this._getContainer();
      // Append Notification
      this._append();
      // Setup removal handlers
      this._setupRemoval();
    },

    /**
     * Create Message Wrapper
     * Optimized: cache className string
     */
    _createMessage() {
      this.messageElement = document.createElement("div");

      // Cache className to avoid template literal recreation
      if (!this._messageClassName) {
        this._messageClassName = `${this.settings.messageElement} flavorlike-${this.settings.messageType}`;
      }
      this.messageElement.className = this._messageClassName;

      this.messageElement.textContent = this.settings.messageText;
      this.messageElement.setAttribute("role", "alert");
      this.messageElement.setAttribute("aria-live", "polite");
    },

    /**
     * Get or create notification container
     */
    _getContainer() {
      this.notifContainer = getOrCreateContainer(
        this.element,
        this.settings.notifContainer
      );
    },

    /**
     * Append notice to container
     * Optimized: batch DOM operations
     */
    _append() {
      if (!this.notifContainer || !this.messageElement) return;

      // Single DOM operation
      this.notifContainer.appendChild(this.messageElement);

      // Trigger event after DOM update
      requestAnimationFrame(() => {
        triggerEvent(this.notifContainer, "FlavorLikeNotificationAppend", {
          messageElement: this.messageElement
        });
      });
    },

    /**
     * Setup removal handlers (click and timeout)
     * Optimized: use arrow function to avoid binding
     */
    _setupRemoval() {
      if (!this.messageElement) return;

      // Remove Message On Click - use arrow function for better performance
      this.messageElement.addEventListener("click", () => {
        this.remove();
      }, { once: true, passive: true }); // passive for better scroll performance

      // Remove Message With Timeout
      if (this.settings.timeout && this.settings.timeout > 0) {
        this.timeoutId = setTimeout(() => {
          this.remove();
        }, this.settings.timeout);
      }
    },

    /**
     * Remove message with fade out animation
     * Optimized to prevent multiple calls
     */
    remove() {
      if (this.isRemoving || !this.messageElement) return;
      this.isRemoving = true;

      // Clear timeouts if still pending
      if (this.timeoutId) {
        clearTimeout(this.timeoutId);
        this.timeoutId = null;
      }
      if (this.fadeTimeoutId) {
        clearTimeout(this.fadeTimeoutId);
        this.fadeTimeoutId = null;
      }

      // Remove message with fade out
      fadeOut(this.messageElement, () => {
        this._cleanup();
      }, this);
    },

    /**
     * Cleanup after removal
     * Optimized: batch DOM operations
     */
    _cleanup() {
      if (!this.messageElement) return;

      const messageEl = this.messageElement;
      const container = this.notifContainer;

      // Remove element from DOM
      if (messageEl.parentNode) {
        messageEl.remove();
      }

      // Check if container is empty and remove it
      if (container && container.children.length === 0) {
        if (container.parentNode) {
          container.remove();
          // Clear cache when container is removed
          containerCache.delete(this.element);
        }
      }

      // Trigger removal event
      triggerEvent(this.element, "FlavorLikeRemoveNotification", {
        messageElement: messageEl
      });

      // Cleanup references
      this.messageElement = null;
      this.notifContainer = null;
      this.isRemoving = false;
      this._messageClassName = null;
    }
  };

  // Expose plugin to window for global access
  window[pluginName] = Plugin;

  // Expose as jQuery plugin for backward compatibility (if jQuery is available)
  // This allows users' existing jQuery code to continue working
  // Example: $(document.body).FlavorLikeNotifications({...})
  if (typeof jQuery !== 'undefined' && jQuery && jQuery.fn) {
    jQuery.fn[pluginName] = function (options) {
      return this.each(function () {
        new Plugin(this, options);
      });
    };
  }
})(window, document);

/* ================== assets/js/src/flavor-like.js =================== */


/**
 * Flavor Like - Main Plugin
 * 
 * @fileoverview Core like/unlike functionality with AJAX support
 * @requires ES7 (ES2016) compatible browser
 * @author Flavor Like Team
 * @see https://github.com/Jacky088/flavor-like
 */
(function (window, document, undefined) {
  "use strict";

  // Create the defaults once
  const pluginName = "FlavorLike";
  const defaults = {
    ID: 0,
    nonce: 0,
    type: "",
    append: "",
    appendTimeout: 2000,
    displayLikers: false,
    likersTemplate: "default",
    disablePophover: true,
    isTotal: false,
    factor: "",
    template: "",
    counterSelector: ".count-box",
    generalSelector: ".flavor_like_general_class",
    buttonSelector: ".flavor_like_btn",
    likersSelector: ".flavor_like_likers_wrapper",
  };
  const attributesMap = {
    "flavor-like-id": "ID",
    "flavor-like-nonce": "nonce",
    "flavor-like-type": "type",
    "flavor-like-append": "append",
    "flavor-like-is-total": "isTotal",
    "flavor-like-display-likers": "displayLikers",
    "flavor-like-likers-style": "likersTemplate",
    "flavor-like-disable-pophover": "disablePophover",
    "flavor-like-append-timeout": "appendTimeout",
    "flavor-like-factor": "factor",
    "flavor-like-template": "template",
  };

  // Helper function to get data attribute value
  const getDataAttribute = (element, name) => {
    const camelName = name.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
    if (element.dataset && element.dataset[camelName] !== undefined) {
      return element.dataset[camelName];
    }
    const value = element.getAttribute(`data-${name}`);
    if (value === null) {
      return undefined;
    }
    if (value === "true") return true;
    if (value === "false") return false;
    if (value === "" || value === "null") return null;
    if (!isNaN(value) && value !== "") return Number(value);
    return value;
  };

  // Helper function to trigger custom events (works with both jQuery and vanilla JS)
  const triggerEvent = (element, eventName, data) => {
    const event = new CustomEvent(eventName, {
      bubbles: true,
      cancelable: true,
      detail: data
    });
    element.dispatchEvent(event);

    if (typeof jQuery !== 'undefined' && jQuery && jQuery.fn && jQuery.fn.on) {
      const $element = jQuery(element);
      $element.trigger(eventName, data);
    }
  };

  // Safe Array.from polyfill for older browsers
  const arrayFrom = (arrayLike) => {
    if (Array.from) {
      return Array.from(arrayLike);
    }
    return Array.prototype.slice.call(arrayLike);
  };

  // Helper function to handle multiple elements (like jQuery collection)
  const forEachElement = (elements, callback) => {
    if (!elements) return;
    if (elements.length === undefined) {
      callback(elements, 0);
    } else {
      arrayFrom(elements).forEach(callback);
    }
  };

  // Helper to get siblings (like jQuery .siblings())
  const getSiblings = (element, selector) => {
    const siblings = [];
    const parent = element.parentNode;
    if (!parent) return siblings;
    const children = parent.children;
    for (let i = 0; i < children.length; i++) {
      if (children[i] !== element) {
        if (!selector || children[i].matches(selector)) {
          siblings.push(children[i]);
        }
      }
    }
    return siblings;
  };

  // Helper to get all siblings from multiple elements (like jQuery collection.siblings())
  const getAllSiblings = (elements, selector) => {
    const allSiblings = [];
    const seen = new Set();
    forEachElement(elements, (el) => {
      const siblings = getSiblings(el, selector);
      siblings.forEach((sibling) => {
        if (!seen.has(sibling)) {
          seen.add(sibling);
          allSiblings.push(sibling);
        }
      });
    });
    return allSiblings;
  };

  // Helper to get single element from array/NodeList
  const getSingleElement = (elements) => {
    return Array.isArray(elements) || elements.length !== undefined
      ? elements[0]
      : elements;
  };

  // Helper to normalize boolean values in settings
  const normalizeBooleanValues = (settings, defaults) => {
    for (const key in defaults) {
      if (typeof defaults[key] === 'boolean' && settings[key] != null) {
        settings[key] = settings[key] != 0 && settings[key] !== "0" && settings[key] !== false;
      }
    }
  };

  // The actual plugin constructor
  function Plugin(element, options) {
    this.element = element;
    this.settings = Object.assign({}, defaults, options);
    // Normalize boolean values automatically
    normalizeBooleanValues(this.settings, defaults);
    this._defaults = defaults;
    this._name = pluginName;
    // Store handlers and timeouts for cleanup
    this._boundHandlers = [];
    this._timeouts = [];
    // Initialize fetching flag
    this._isFetchingLikers = false;

    // Create main selectors (like jQuery .find())
    this.buttonElement = this.element.querySelectorAll(this.settings.buttonSelector);

    // read attributes from first button
    const firstButton = this.buttonElement.length > 0 ? this.buttonElement[0] : null;
    if (firstButton) {
      for (const attrName in attributesMap) {
        if (attributesMap.hasOwnProperty(attrName)) {
          const value = getDataAttribute(firstButton, attrName);
          if (value !== undefined) {
            this.settings[attributesMap[attrName]] = value;
          }
        }
      }
      // Normalize boolean values after reading attributes
      normalizeBooleanValues(this.settings, defaults);
    }

    // General element (like jQuery .find())
    this.generalElement = this.element.querySelectorAll(this.settings.generalSelector);

    // Create counter element (like jQuery .find() on collection)
    this.counterElement = [];
    if (this.generalElement.length > 0) {
      forEachElement(this.generalElement, (generalEl) => {
        const counters = generalEl.querySelectorAll(this.settings.counterSelector);
        forEachElement(counters, (counter) => {
          this.counterElement.push(counter);
        });
      });
    }

    // Append dom counter element
    if (this.counterElement.length > 0) {
      forEachElement(this.counterElement, (element) => {
        const counterValue = getDataAttribute(element, "flavor-like-counter-value");
        if (counterValue !== undefined) {
          element.innerHTML = counterValue;
        }
      });
    }
    // Get likers box container element
    this.likersElement = this.element.querySelector(this.settings.likersSelector);

    this.init();
  }

  // Plugin prototype methods
  Plugin.prototype = {
    init() {
      // Attach click listeners to ALL buttons
      if (this.buttonElement && this.buttonElement.length > 0) {
        const boundHandler = this._initLike.bind(this);
        this._boundHandlers.push({ element: this.buttonElement, event: 'click', handler: boundHandler });
        forEachElement(this.buttonElement, (button) => {
          if (button) {
            button.addEventListener("click", boundHandler);
          }
        });
      }
      // Delegate click on general pill container to button
      if (this.generalElement && this.generalElement.length > 0) {
        forEachElement(this.generalElement, (general) => {
          if (general) {
            const pillClickHandler = (e) => {
              if (!e.target.closest(this.settings.buttonSelector)) {
                const btn = general.querySelector(this.settings.buttonSelector);
                if (btn && !btn.disabled) {
                  btn.click();
                }
              }
            };
            this._boundHandlers.push({ element: general, event: 'click', handler: pillClickHandler });
            general.addEventListener("click", pillClickHandler);
          }
        });
      }
      // Call likers box generator (one-time event)
      const firstGeneralEl = this.generalElement.length > 0 ? this.generalElement[0] : null;
      if (firstGeneralEl) {
        const mouseenterHandler = (event) => {
          this._updateLikers(event);
          firstGeneralEl.removeEventListener("mouseenter", mouseenterHandler);
          // Remove from tracking since it removes itself
          const index = this._boundHandlers.findIndex(h => h.handler === mouseenterHandler);
          if (index > -1) this._boundHandlers.splice(index, 1);
        };
        this._boundHandlers.push({ element: firstGeneralEl, event: 'mouseenter', handler: mouseenterHandler });
        firstGeneralEl.addEventListener("mouseenter", mouseenterHandler);
      }
    },

    /**
     * global AJAX callback
     */
    _ajax(args, callback) {
      const formData = new FormData();
      for (const key in args) {
        if (args.hasOwnProperty(key)) {
          formData.append(key, args[key]);
        }
      }

      const self = this;

      fetch(flavor_like_params.ajax_url, {
        method: "POST",
        body: formData,
      })
        .then((response) => {
          if (!response.ok) {
            throw new Error("HTTP " + response.status);
          }
          return response.json();
        })
        .then(callback)
        .catch((error) => {
          console.error("Flavor Like AJAX error:", error);
          if (self.generalElement) {
            forEachElement(self.generalElement, (el) => {
              el.classList.remove("flavor_like_is_loading");
              el.classList.remove("flavor_like_is_getting_likers_list");
            });
          }
          self._isFetchingLikers = false;
          if (self.buttonElement) {
            forEachElement(self.buttonElement, (btn) => {
              btn.classList.remove("flavor-like-busy");
              btn.disabled = false;
            });
          }
          if (
            flavor_like_params &&
            flavor_like_params.notifications &&
            flavor_like_params.ajax_error
          ) {
            self._sendNotification("error", flavor_like_params.ajax_error);
          }
          triggerEvent(document, "FlavorLikeUpdated", self.element);
        });
    },

    /**
     * init flavor_like core process
     */
    _initLike(event) {
      event.stopPropagation();
      const currentBtn = event.currentTarget;
      if (currentBtn && (currentBtn.classList.contains("flavor-like-busy") || currentBtn.classList.contains("flavor_like_click_is_disabled"))) {
        return;
      }
      // Update element if there's more than one button
      this._maybeUpdateElements(event);
      // Check for same buttons elements
      this._updateSameButtons();
      // Check for same likers elements
      this._updateSameLikers();
      // Lock button to prevent duplicate clicks without triggering theme :disabled opacity drops
      if (this.buttonElement) {
        forEachElement(this.buttonElement, (btn) => {
          btn.classList.add("flavor-like-busy");
        });
      }
      // Manipulations
      triggerEvent(document, "FlavorLikeLoading", this.element);
      // Add progress class
      if (this.generalElement) {
        forEachElement(this.generalElement, (el) => {
          el.classList.add("flavor_like_is_loading");
        });
      }
      // Start AJAX process
      this._ajax(
        {
          action: "flavor_like_process",
          id: this.settings.ID,
          nonce: this.settings.nonce,
          factor: this.settings.factor,
          type: this.settings.type,
          template: this.settings.template,
          displayLikers: this.settings.displayLikers,
          likersTemplate: this.settings.likersTemplate,
        },
        (response) => {
          //remove progress class
          if (this.generalElement) {
            forEachElement(this.generalElement, (el) => {
              el.classList.remove("flavor_like_is_loading");
            });
          }
          // Make changes
          if (response.success) {
            this._updateMarkup(response);
            // Append html data
            this._appendChild();
          } else if (response.data && response.data.hasToast) {
            this._sendNotification("error", response.data.message);
          }
          // Re-enable button
          if (this.buttonElement) {
            forEachElement(this.buttonElement, (btn) => {
              btn.classList.remove("flavor-like-busy");
              btn.disabled = false;
            });
          }
          // Add new trigger when process finished
          triggerEvent(document, "FlavorLikeUpdated", this.element);
        }
      );
    },

    _maybeUpdateElements(event) {
      this.buttonElement = event.currentTarget;
      this.generalElement = this.buttonElement.closest(this.settings.generalSelector);
      if (this.generalElement) {
        this.counterElement = this.generalElement.querySelectorAll(this.settings.counterSelector);
      } else {
        this.counterElement = [];
      }
      this.settings.factor = getDataAttribute(this.buttonElement, "flavor-like-factor");
    },

    /**
     * append child
     */
    _appendChild() {
      if (this.settings.append !== "" && this.buttonElement) {
        let sourceElements = [];

        // Check if append is HTML content (starts with <) or a CSS selector
        if (this.settings.append.trim().startsWith('<')) {
          // Parse HTML content
          const tempDiv = document.createElement("div");
          tempDiv.innerHTML = this.settings.append;
          // Collect all children by removing them from tempDiv
          while (tempDiv.firstChild) {
            sourceElements.push(tempDiv.removeChild(tempDiv.firstChild));
          }
        } else {
          // Try to use as CSS selector
          const appendedElement = document.querySelector(this.settings.append);
          if (appendedElement) {
            sourceElements.push(appendedElement);
          }
        }

        if (sourceElements.length > 0) {
          const appendedElements = [];
          forEachElement(this.buttonElement, (button) => {
            if (button) {
              sourceElements.forEach((sourceElement) => {
                const clonedElement = sourceElement.cloneNode(true);
                button.appendChild(clonedElement);
                appendedElements.push(clonedElement);
              });
            }
          });

          if (this.settings.appendTimeout && appendedElements.length > 0) {
            const timeoutId = setTimeout(() => {
              appendedElements.forEach((el) => {
                if (el && el.parentNode) {
                  el.remove();
                }
              });
            }, this.settings.appendTimeout);
            this._timeouts.push(timeoutId);
          }
        }
      }
    },

    /**
     * update button markup and calling some actions
     */
    _updateMarkup(response) {
      // Set sibling general elements
      this._setSbilingElement();
      // Set sibling button elements
      this._setSbilingButtons();
      // Update general element class names
      this._updateGeneralClassNames(response.data.status);
      // If data exist
      if (response.data.data !== null) {
        // Update counter + check refresh likers box
        if (response.data.status !== 5) {
          this.__updateCounter(response.data.data);
          // Refresh likers box on data update
          if (
            this.settings.displayLikers &&
            typeof response.data.likers !== "undefined"
          ) {
            this._updateLikersMarkup(response.data.likers);
          }
        }
        // Update button status
        this._updateButton(response.data.btnText, response.data.status);
        // Trigger Bilibili-style energetic animation on like action
        if (response.data.status === 1 || response.data.status === 3 || response.data.status === 4) {
          this._triggerBilibiliAnimation();
        }
      }
      // Display Notifications
      if (response.data.hasToast) {
        this._sendNotification(
          response.data.messageType,
          response.data.message
        );
      }
    },

    _updateGeneralClassNames(status) {
      const classNameObj = {
        start: "flavor_like_is_not_liked",
        active: "flavor_like_is_liked",
        deactive: "flavor_like_is_unliked",
        disable: "flavor_like_click_is_disabled",
      };

      // Remove status from sibling element
      if (this.siblingElement && this.siblingElement.length) {
        forEachElement(this.siblingElement, (el) => {
          el.classList.remove(classNameObj.active, classNameObj.deactive);
        });
      }

      // Update general element(s)
      forEachElement(this.generalElement, (generalEl) => {
        if (!generalEl) return;

        switch (status) {
          case 1:
            generalEl.classList.add(classNameObj.active);
            generalEl.classList.remove(classNameObj.start);
            const firstChild = generalEl.firstElementChild;
            if (firstChild) {
              firstChild.classList.add(classNameObj.disable);
            }
            break;

          case 2:
            generalEl.classList.add(classNameObj.deactive);
            generalEl.classList.remove(classNameObj.active);
            break;

          case 3:
            generalEl.classList.add(classNameObj.active);
            generalEl.classList.remove(classNameObj.deactive);
            break;

          case 0:
          case 5:
            generalEl.classList.add(classNameObj.disable);
            break;
        }
      });

      // Handle sibling disable for case 0 and 5
      if ((status === 0 || status === 5) && this.siblingElement && this.siblingElement.length) {
        forEachElement(this.siblingElement, (el) => {
          el.classList.add(classNameObj.disable);
        });
      }
    },

    _arrayToString(data) {
      return data.join(" ");
    },

    _setSbilingElement() {
      // Like jQuery: this.generalElement.siblings()
      // When generalElement is a collection, get siblings of ALL elements
      if (this.generalElement.length !== undefined && this.generalElement.length > 1) {
        this.siblingElement = getAllSiblings(this.generalElement);
      } else {
        const singleEl = getSingleElement(this.generalElement);
        this.siblingElement = singleEl ? getSiblings(singleEl) : [];
      }
    },

    _setSbilingButtons() {
      // Like jQuery: this.buttonElement.siblings(selector)
      // When buttonElement is a collection, get siblings of ALL elements
      if (this.buttonElement.length !== undefined && this.buttonElement.length > 1) {
        this.siblingButton = getAllSiblings(this.buttonElement, this.settings.buttonSelector);
      } else {
        const singleEl = getSingleElement(this.buttonElement);
        this.siblingButton = singleEl ? getSiblings(singleEl, this.settings.buttonSelector) : [];
      }
    },

    /**
     * Simple counter update (no up/down or isTotal handling)
     */
    __updateCounter(counterValue) {
      // Update counter element
      forEachElement(this.counterElement, (element) => {
        element.setAttribute("data-flavor-like-counter-value", counterValue);
        element.innerHTML = counterValue;
        element.classList.remove("flavor-like-count-flip");
        void element.offsetWidth;
        element.classList.add("flavor-like-count-flip");
      });

      const buttonEl = getSingleElement(this.buttonElement);
      triggerEvent(document, "FlavorLikeCounterUpdated", [buttonEl]);
    },

    /**
     * Fetch likers data via AJAX
     * Prevents duplicate requests
     */
    _fetchLikersData() {
      if (!this.settings.displayLikers) {
        this._isFetchingLikers = false;
        return;
      }

      // Prevent duplicate requests
      if (this._isFetchingLikers) {
        return;
      }

      this._isFetchingLikers = true;

      const generalEl = getSingleElement(this.generalElement);
      if (generalEl) {
        generalEl.classList.add("flavor_like_is_getting_likers_list");
      }

      this._ajax(
        {
          action: "flavor_like_get_likers",
          id: this.settings.ID,
          nonce: this.settings.nonce,
          type: this.settings.type,
          displayLikers: this.settings.displayLikers,
          likersTemplate: this.settings.likersTemplate,
        },
        (response) => {
          if (generalEl) {
            generalEl.classList.remove("flavor_like_is_getting_likers_list");
          }
          this._isFetchingLikers = false;
          if (response.success) {
            this._updateLikersMarkup(response.data);
          } else {
            this._updateLikersMarkup("");
          }
        }
      );
    },

    /**
     * Get all sibling wrapper elements that should have tooltips
     */
    _getAllTooltipElements() {
      const factorMethod =
        typeof this.settings.factor !== "undefined" && this.settings.factor
          ? `_${this.settings.factor}`
          : "";
      const buttonSelector = `.wp_${this.settings.type.toLowerCase()}${factorMethod}_btn_${this.settings.ID}`;
      const allSameButtons = document.querySelectorAll(buttonSelector);

      const wrapperElements = [];
      forEachElement(allSameButtons, (btn) => {
        const wrapper = btn.closest('.flavorlike');
        if (wrapper && !wrapperElements.includes(wrapper)) {
          wrapperElements.push(wrapper);
        }
      });

      return wrapperElements.length > 0 ? wrapperElements : [this.element];
    },

    /**
     * init & update likers box
     */
    _updateLikers(event) {
      if (this.settings.displayLikers) {
        // return on these conditions
        if (
          this.settings.likersTemplate === "popover" &&
          getDataAttribute(this.element, "flavor-like-tooltip")
        ) {
          return;
        } else if (
          this.settings.likersTemplate === "default" &&
          this.likersElement &&
          (this.likersElement.length === undefined || this.likersElement.length > 0)
        ) {
          return;
        }

        // Handle popover tooltips
        if (this.settings.likersTemplate === "popover") {
          if (typeof FlavorLikeTooltipPlugin !== "undefined") {
            const tooltipId = `${this.settings.type.toLowerCase()}-${this.settings.ID}`;

            // Create tooltip only for current element (not all siblings) to ensure correct hover behavior
            const currentInstance = window.FlavorLikeTooltip && window.FlavorLikeTooltip.getInstanceByElement
              ? window.FlavorLikeTooltip.getInstanceByElement(this.element)
              : null;

            if (!currentInstance) {
              new FlavorLikeTooltipPlugin(this.element, {
                id: tooltipId,
                position: "top",
                child: this.settings.generalSelector,
                theme: "white",
                size: "tiny",
                trigger: "hover",
                dataFetcher: (element, tooltipId) => {
                  // Don't set flag here - let _fetchLikersData handle it
                  // This prevents the flag from blocking the AJAX request
                  this._fetchLikersData();
                }
              });
            }
          }
        } else {
          // For default template, fetch data directly
          this._fetchLikersData();
        }

        if (event) {
          event.stopImmediatePropagation();
        }
        return false;
      }
    },

    /**
     * Update likers markup
     */
    _updateLikersMarkup(data) {
      if (this.settings.likersTemplate === "popover") {
        this.likersElement = this.element;
        const tooltipId = `${this.settings.type.toLowerCase()}-${this.settings.ID}`;

        const template = data && typeof data === 'object' ? data.template : data;
        const templateContent = template || "";

        const allTooltipElements = this._getAllTooltipElements();

        // Update content for all siblings (existing instances and pre-populate for future instances)
        forEachElement(allTooltipElements, (wrapperEl) => {
          // Update existing tooltip instances via events
          const updateEvent = new CustomEvent("tooltip-content-updated", {
            bubbles: true,
            detail: {
              element: wrapperEl,
              content: templateContent
            }
          });
          wrapperEl.dispatchEvent(updateEvent);
          document.dispatchEvent(updateEvent);

          // Pre-populate content for siblings that don't have tooltip instances yet
          // This ensures when they're hovered, content is already available
          let hiddenContent = wrapperEl.querySelector('[data-tooltip-content]');
          if (!hiddenContent) {
            hiddenContent = document.createElement("div");
            hiddenContent.setAttribute('data-tooltip-content', '');
            hiddenContent.setAttribute('data-tooltip-state', 'ready');
            hiddenContent.style.display = 'none';
            wrapperEl.appendChild(hiddenContent);
          }
          hiddenContent.innerHTML = templateContent;
          hiddenContent.setAttribute('data-tooltip-state', 'ready');
        });
      } else {
        // Handle both single element and NodeList/array (from _updateSameLikers)
        const hasLikersElement = this.likersElement &&
          (this.likersElement.length === undefined
            ? true
            : this.likersElement.length > 0);

        if (!hasLikersElement && data && data.template) {
          // If the likers container doesn't exist, create it
          const tempDiv = document.createElement("div");
          tempDiv.innerHTML = data.template;
          const newElement = tempDiv.firstElementChild;
          if (newElement) {
            this.element.appendChild(newElement);
            this.likersElement = newElement;
          }
        }

        // Update all likers elements (handles both single element and NodeList)
        if (this.likersElement) {
          const elementsToUpdate = this.likersElement.length !== undefined
            ? arrayFrom(this.likersElement)
            : [this.likersElement];

          // Handle data as object with template property, or as string/empty
          const template = (data && typeof data === 'object' && data.template)
            ? data.template
            : (typeof data === 'string' ? data : '');

          forEachElement(elementsToUpdate, (likersEl) => {
            if (!likersEl) return;
            if (template) {
              likersEl.style.display = "";
              likersEl.innerHTML = template;
            } else {
              likersEl.style.display = "none";
              likersEl.innerHTML = "";
            }
          });
        }
      }

      const template = data && typeof data === 'object' ? data.template : data;
      triggerEvent(document, "FlavorLikeLikersMarkupUpdated", [
        this.likersElement,
        this.settings.likersTemplate,
        template
      ]);
    },

    /**
     * Update the elements of same buttons at the same time
     */
    _updateSameButtons() {
      // Get buttons with same unique class names
      const factorMethod =
        typeof this.settings.factor !== "undefined" && this.settings.factor
          ? `_${this.settings.factor}`
          : "";
      const selector = `.wp_${this.settings.type.toLowerCase()}${factorMethod}_btn_${this.settings.ID}`;
      this.sameButtons = document.querySelectorAll(selector);
      // Update general elements (only when there are multiple same buttons)
      if (this.sameButtons.length > 1) {
        this.buttonElement = this.sameButtons;
        // Get general elements for all buttons (like jQuery .closest() on collection)
        const generalElements = [];
        forEachElement(this.sameButtons, (btn) => {
          const genEl = btn.closest(this.settings.generalSelector);
          if (genEl) {
            generalElements.push(genEl);
          }
        });
        this.generalElement = generalElements.length === 1 ? generalElements[0] : generalElements;
        // Get counter elements from all general elements (like jQuery .find() on collection)
        const counterElements = [];
        forEachElement(generalElements, (genEl) => {
          const counters = genEl.querySelectorAll(this.settings.counterSelector);
          forEachElement(counters, (counter) => {
            counterElements.push(counter);
          });
        });
        this.counterElement = counterElements;
      }
    },

    /**
     * Update the elements of same likers at the same time
     */
    _updateSameLikers() {
      const selector = `.wp_${this.settings.type.toLowerCase()}_likers_${this.settings.ID}`;
      this.sameLikers = document.querySelectorAll(selector);
      // Update general elements
      if (this.sameLikers.length > 1) {
        this.likersElement = this.sameLikers;
      }
    },

    /**
     * Get likers wrapper element
     */
    _getLikersElement() {
      return this.likersElement;
    },

    /**
     * Control actions (simple version - no up/down factor handling)
     */
    _updateButton(btnText, status) {
      forEachElement(this.buttonElement, (buttonEl) => {
        if (!buttonEl) return;

        if (status === 4) {
          buttonEl.classList.add("image-unlike", "flavor_like_btn_is_active");
        } else {
          buttonEl.classList.toggle("image-unlike");
          buttonEl.classList.toggle("flavor_like_btn_is_active");
        }

        // Safely update text label if btnText is provided and non-empty
        // Target .flavor-like-label specifically, or non-icon spans as fallback to prevent wiping icon
        if (btnText !== null && btnText !== "") {
          const label = buttonEl.querySelector(".flavor-like-label") ||
            (buttonEl.classList.contains("flavor_like_put_text")
              ? buttonEl.querySelector("span:not(.flavor-like-icon)")
              : null);
          if (label) {
            label.textContent = btnText;
          }
        }
      });

      // Update sibling buttons (remove active state from siblings)
      if (this.siblingElement && this.siblingElement.length) {
        forEachElement(this.siblingElement, (sibling) => {
          const siblingBtn = sibling.querySelector(this.settings.buttonSelector);
          if (siblingBtn) {
            siblingBtn.classList.remove("image-unlike", "flavor_like_btn_is_active");
          }
        });
      }
      if (this.siblingButton && this.siblingButton.length) {
        forEachElement(this.siblingButton, (siblingBtn) => {
          siblingBtn.classList.remove("image-unlike", "flavor_like_btn_is_active");
        });
      }
    },

    /**
     * Trigger Bilibili-style energetic like animation (B站风格弹性倾斜、粒子星芒与漂浮+1)
     */
    _triggerBilibiliAnimation() {
      const generalEls = this.generalElement && this.generalElement.length !== undefined
        ? arrayFrom(this.generalElement)
        : [getSingleElement(this.generalElement)];

      forEachElement(generalEls, (generalEl) => {
        if (!generalEl) return;

        // 1. Rebound entire pill & kick icon
        generalEl.classList.remove("flavor-like-animating");
        void generalEl.offsetWidth; // Force CSS reflow to re-trigger keyframes
        generalEl.classList.add("flavor-like-animating");

        // 2. Spawn radial burst shockwave & sparkles centered on the icon
        const iconEl = generalEl.querySelector(".flavor-like-icon, .flavorlike-clap-icon, .flavorlike-svg-heart");
        const burstEl = document.createElement("div");
        burstEl.className = "flavor-like-burst-effect";
        burstEl.setAttribute("aria-hidden", "true");
        burstEl.innerHTML = '<span class="burst-ring"></span>' +
          '<span class="burst-spark s1"></span>' +
          '<span class="burst-spark s2"></span>' +
          '<span class="burst-spark s3"></span>' +
          '<span class="burst-spark s4"></span>' +
          '<span class="burst-spark s5"></span>' +
          '<span class="burst-spark s6"></span>';

        if (iconEl) {
          const iconRect = iconEl.getBoundingClientRect();
          const genRect = generalEl.getBoundingClientRect();
          if (iconRect.width > 0 && genRect.width > 0) {
            const iconLeft = (iconRect.left - genRect.left) + (iconRect.width / 2);
            const iconTop = (iconRect.top - genRect.top) + (iconRect.height / 2);
            burstEl.style.left = iconLeft + "px";
            burstEl.style.top = iconTop + "px";
          }
        }
        generalEl.appendChild(burstEl);

        // 3. Spawn floating +1 bubble
        const bubble = document.createElement("div");
        bubble.className = "flavor-like-float-bubble";
        bubble.setAttribute("aria-hidden", "true");
        bubble.textContent = "+1";
        generalEl.appendChild(bubble);

        // 4. Auto-remove burst & bubble after animation completes
        const cleanupTimeout = setTimeout(() => {
          if (burstEl.parentNode) burstEl.parentNode.removeChild(burstEl);
          if (bubble.parentNode) bubble.parentNode.removeChild(bubble);
          generalEl.classList.remove("flavor-like-animating");
        }, 850);
        this._timeouts.push(cleanupTimeout);
      });
    },

    /**
     * Send notification by 'FlavorLikeNotifications' plugin
     */
    _sendNotification(messageType, messageText) {
      if (typeof FlavorLikeNotifications !== "undefined") {
        new FlavorLikeNotifications(document.body, {
          messageType,
          messageText,
        });
      }
    },

    /**
     * Cleanup method to prevent memory leaks
     */
    destroy() {
      // Remove all event listeners
      this._boundHandlers.forEach(({ element, event, handler }) => {
        if (element && element.length !== undefined) {
          forEachElement(element, (el) => {
            if (el) el.removeEventListener(event, handler);
          });
        } else if (element) {
          element.removeEventListener(event, handler);
        }
      });
      this._boundHandlers = [];

      // Clear all timeouts
      this._timeouts.forEach((timeoutId) => {
        clearTimeout(timeoutId);
      });
      this._timeouts = [];

      // Reset flags
      this._isFetchingLikers = false;
    },
  };

  // Expose plugin to window for global access
  window[pluginName] = Plugin;

  // Expose as jQuery plugin for backward compatibility
  if (typeof jQuery !== 'undefined' && jQuery && jQuery.fn) {
    jQuery.fn[pluginName] = function (options) {
      return this.each(function () {
        if (!this.hasAttribute || !this.hasAttribute("data-flavor-like-initialized")) {
          try {
            new Plugin(this, options);
            if (this.setAttribute) {
              this.setAttribute("data-flavor-like-initialized", "true");
            }
          } catch (err) {
            if (window.console && typeof window.console.error === "function") {
              window.console.error("Flavor Like: failed to initialize button", this, err);
            }
            if (this && this.setAttribute) {
              this.setAttribute("data-flavor-like-initialized", "error");
            }
          }
        }
      });
    };
  }
})(window, document);

/* ================== assets/js/src/scripts.js =================== */


/**
 * Flavor Like Scripts - Initialization
 *
 * @fileoverview Auto-initializes Flavor Like plugin on page load and dynamic content
 * @requires ES7 (ES2016) compatible browser
 * @author Flavor Like Team
 * @see https://github.com/Jacky088/flavor-like
 */
(function (window, document) {
  "use strict";

  const arrayFrom = (arrayLike) => {
    if (Array.from) {
      return Array.from(arrayLike);
    }
    return Array.prototype.slice.call(arrayLike);
  };

  const initFlavorLike = (elements) => {
    if (!elements || typeof FlavorLike === "undefined") {
      return;
    }

    const elementArray = elements.length !== undefined ? arrayFrom(elements) : [elements];

    elementArray.forEach((element) => {
      if (element && !element.hasAttribute("data-flavor-like-initialized")) {
        // Isolate each button init so one broken instance (CSS conflict,
        // malformed markup, theme-injected wrappers) cannot leave the rest
        // of the page unbound — see deactivation reports of "squished
        // button that doesn't do anything".
        try {
          new FlavorLike(element);
          element.setAttribute("data-flavor-like-initialized", "true");
        } catch (err) {
          if (window.console && typeof window.console.error === "function") {
            window.console.error("Flavor Like: failed to initialize button", element, err);
          }
          // Mark as initialized so we don't retry on every mutation batch.
          if (element && element.setAttribute) {
            element.setAttribute("data-flavor-like-initialized", "error");
          }
        }
      }
    });
  };

  const pendingElements = new Set();
  let mutationFrameScheduled = false;

  const flushPendingInits = () => {
    mutationFrameScheduled = false;

    if (!pendingElements.size) {
      return;
    }

    const batch = arrayFrom(pendingElements);
    pendingElements.clear();
    initFlavorLike(batch);
  };

  const queueInit = (element) => {
    if (!element || element.nodeType !== 1 || !element.matches(".flavorlike")) {
      return;
    }

    pendingElements.add(element);

    if (mutationFrameScheduled) {
      return;
    }

    mutationFrameScheduled = true;
    window.requestAnimationFrame(flushPendingInits);
  };

  const collectMatchingNodes = (node, elementSelector, callback) => {
    if (node.nodeType !== 1) {
      return;
    }

    if (node.matches && node.matches(elementSelector)) {
      callback(node);
    }

    if (node.querySelectorAll) {
      arrayFrom(node.querySelectorAll(elementSelector)).forEach(callback);
    }
  };

  const FlavorLikeOnElementInserted = (containerSelector, elementSelector, callback) => {
    const onMutationsObserved = (mutations) => {
      mutations.forEach((mutation) => {
        if (!mutation.addedNodes.length) {
          return;
        }

        mutation.addedNodes.forEach((node) => {
          collectMatchingNodes(node, elementSelector, callback);
        });
      });
    };

    const target = document.querySelector(containerSelector);
    if (!target) {
      return null;
    }

    const MutationObserver = window.MutationObserver || window.WebKitMutationObserver;
    if (!MutationObserver) {
      return null;
    }

    const observer = new MutationObserver(onMutationsObserved);
    observer.observe(target, {
      childList: true,
      subtree: true,
    });

    return observer;
  };

  initFlavorLike(document.querySelectorAll(".flavorlike"));

  // Observe body so custom load-more, AJAX, and page-builder injections keep working.
  FlavorLikeOnElementInserted("body", ".flavorlike", queueInit);
})(window, document);