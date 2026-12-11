document.addEventListener("DOMContentLoaded", () => {
  const body = document.body;
  const currentPage = body.dataset.page;

  document.querySelectorAll("[data-nav]").forEach((link) => {
    if (link.dataset.nav === currentPage) link.classList.add("is-active");
  });

  document.querySelectorAll("[data-year]").forEach((year) => {
    year.textContent = new Date().getFullYear();
  });

  const menuToggle = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".main-nav");

  menuToggle?.addEventListener("click", () => {
    const isOpen = body.classList.toggle("menu-open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "Fermer le menu" : "Ouvrir le menu");
  });

  nav?.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      body.classList.remove("menu-open");
      menuToggle?.setAttribute("aria-expanded", "false");
      menuToggle?.setAttribute("aria-label", "Ouvrir le menu");
    });
  });

  initBrandLogos();
  initBeforeAfterSliders();
  initFilters();
  initProjectModal();
  initContactForm();

  window.addEventListener("pageshow", initBeforeAfterSliders);
});

function initBrandLogos() {
  document.querySelectorAll(".brand-logo").forEach((mark) => {
    const image = mark.querySelector("img");
    if (!image) return;

    const showFallback = () => mark.classList.add("is-missing");
    const showLogo = () => mark.classList.remove("is-missing");

    image.addEventListener("error", showFallback, { once: true });
    image.addEventListener("load", showLogo, { once: true });
    if (image.complete && !image.naturalWidth) showFallback();
  });
}

function initBeforeAfterSliders() {
  document.querySelectorAll("[data-before-after]").forEach((slider) => {
    const handle = slider.querySelector(".before-after-handle");
    const media = slider.querySelector(".before-after-media");
    const overlay = slider.querySelector(".before-after-overlay");
    const beforeLayer = overlay?.querySelector(".before-after-layer, img");
    if (!handle || !media || !overlay || !beforeLayer) return;
    const mediaLabel = slider.hasAttribute("data-video-comparison") ? "la vidéo avant" : "l’image avant";

    if (slider.beforeAfterRefresh) {
      slider.beforeAfterRefresh();
      return;
    }

    let activePointer = null;
    let bounds = null;
    let frame = 0;
    const initialValue = Number(handle.getAttribute("aria-valuenow"));
    let value = Number.isFinite(initialValue) ? Math.max(0, Math.min(100, initialValue)) : 50;

    // Translate fixed-size layers without resizing the media or forcing layout.
    const render = () => {
      frame = 0;
      overlay.style.transform = `translate3d(${value - 100}%, 0, 0)`;
      beforeLayer.style.transform = `translate3d(${100 - value}%, 0, 0)`;
      handle.style.left = `${value}%`;
      handle.setAttribute("aria-valuenow", String(Math.round(value)));
      handle.setAttribute("aria-valuetext", `${Math.round(value)} % de ${mediaLabel}`);
    };

    const setValue = (nextValue) => {
      value = Math.max(0, Math.min(100, nextValue));
      if (!frame) frame = requestAnimationFrame(render);
    };

    const setFromPointer = (event) => {
      if (!bounds?.width) return;
      setValue(((event.clientX - bounds.left) / bounds.width) * 100);
    };

    slider.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      if (event.pointerType === "mouse") event.preventDefault();
      bounds = media.getBoundingClientRect();
      activePointer = event.pointerId;
      slider.classList.add("is-dragging");
      document.body.classList.add("is-comparing");
      handle.focus({ preventScroll: true });
      slider.setPointerCapture?.(event.pointerId);
      setFromPointer(event);
    });

    slider.addEventListener("pointermove", (event) => {
      if (event.pointerId !== activePointer) return;
      setFromPointer(event);
    });

    const stopDragging = (event) => {
      if (activePointer === null || (event && event.pointerId !== activePointer)) return;
      if (event?.type === "pointerup") setFromPointer(event);
      const pointerId = activePointer;
      activePointer = null;
      bounds = null;
      slider.classList.remove("is-dragging");
      document.body.classList.remove("is-comparing");
      if (slider.hasPointerCapture?.(pointerId)) slider.releasePointerCapture(pointerId);
    };

    slider.addEventListener("pointerup", stopDragging);
    slider.addEventListener("pointercancel", stopDragging);
    slider.addEventListener("lostpointercapture", stopDragging);
    window.addEventListener("pointerup", stopDragging);

    handle.addEventListener("keydown", (event) => {
      const keys = {
        ArrowLeft: -5,
        ArrowDown: -5,
        ArrowRight: 5,
        ArrowUp: 5,
      };

      if (event.key === "Home") {
        event.preventDefault();
        setValue(0);
        return;
      }

      if (event.key === "End") {
        event.preventDefault();
        setValue(100);
        return;
      }

      if (keys[event.key] !== undefined) {
        event.preventDefault();
        setValue(value + keys[event.key]);
      }
    });

    const refreshBounds = () => {
      if (activePointer !== null) bounds = media.getBoundingClientRect();
    };
    window.addEventListener("resize", refreshBounds);
    window.addEventListener("scroll", refreshBounds, { passive: true });
    slider.beforeAfterRefresh = () => {
      stopDragging();
      cancelAnimationFrame(frame);
      render();
    };
    render();
  });
}

function initFilters() {
  const buttons = document.querySelectorAll(".filter-button");
  const cards = document.querySelectorAll(".work-card");
  if (!buttons.length || !cards.length) return;

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      buttons.forEach((item) => item.classList.remove("is-active"));
      button.classList.add("is-active");
      const filter = button.dataset.filter;

      cards.forEach((card) => {
        const shouldShow = filter === "all" || card.dataset.category === filter;
        card.classList.toggle("is-hidden", !shouldShow);
      });
    });
  });
}

function initProjectModal() {
  const modal = document.querySelector(".project-modal");
  if (!modal) return;

  const title = modal.querySelector("#modal-title");
  const player = modal.querySelector(".modal-player");
  const embed = modal.querySelector(".modal-embed");
  const image = modal.querySelector(".modal-image");
  const experience = modal.querySelector("[data-modal-experience]");
  const videoStatus = modal.querySelector("[data-video-status]");
  const youtube = embed && window.PortfolioVideo ? window.PortfolioVideo(embed, videoStatus) : null;
  const openButtons = document.querySelectorAll(".open-project");
  const closeButtons = modal.querySelectorAll("[data-close-modal]");
  let experienceRevision = 0;
  let disposeExperience;

  const resetExperience = () => {
    experienceRevision += 1;
    disposeExperience?.();
    disposeExperience = undefined;
    if (experience) experience.hidden = true;
    modal.classList.remove("is-interactive");
  };

  const close = () => {
    resetExperience();
    modal.classList.remove("is-open");
    modal.classList.remove("is-compact");
    modal.classList.remove("is-poster");
    modal.setAttribute("aria-hidden", "true");
    modal.inert = true;
    modal.inert = true;
    document.body.classList.remove("modal-open");
    if (player) {
      player.pause();
      player.removeAttribute("src");
      player.load();
      player.hidden = true;
    }
    if (embed) {
      if (youtube) youtube.stop();
      else embed.removeAttribute("src");
      embed.removeAttribute("title");
      embed.hidden = true;
    }
    if (image) {
      image.removeAttribute("src");
      image.removeAttribute("alt");
      image.hidden = true;
    }
  };

  openButtons.forEach((button) => {
    button.addEventListener("click", () => {
      resetExperience();
      const video = button.dataset.video;
      const youtubeId = button.dataset.youtube;
      const isEye = experience && button.dataset.interactive === "spectral-eye";
      const imageSrc = button.dataset.image || (isEye && button.querySelector("img")?.getAttribute("src"));
      const projectTitle = button.dataset.project || "Projet";
      title.textContent = projectTitle;
      const description=modal.querySelector('[data-media-description]');
      if(description && isEye){
        description.textContent = "Déplacez le pointeur pour orienter le regard. Cliquez ou touchez l’œil pour le faire cligner.";
      } else if(description){
        const kind=button.dataset.caption||button.closest('.work-card')?.querySelector('.work-card-info span')?.textContent.trim()||(imageSrc?'Affiche':'Montage vidéo');
        description.textContent=`${projectTitle} — ${kind}. ${youtubeId?'Lecture intégrée sur YouTube.':imageSrc?'Affiche présentée dans son format complet.':'Utilisez les commandes du lecteur pour lancer la vidéo.'}`;
      }
      modal.classList.toggle("is-compact", button.dataset.modalSize === "compact");
      modal.classList.toggle("is-poster", Boolean(imageSrc) && !isEye);
      modal.classList.toggle("is-interactive", Boolean(isEye));
      if (player) {
        player.pause();
        player.removeAttribute("src");
        player.hidden = !video;
      }
      if (image) {
        image.hidden = !imageSrc;
        if (imageSrc) {
          image.src = imageSrc;
          image.alt = button.dataset.project || "Projet";
        } else {
          image.removeAttribute("src");
          image.removeAttribute("alt");
        }
      }
      if (embed) {
        embed.hidden = !youtubeId;
        if (youtubeId) {
          if (youtube) youtube.open(youtubeId, projectTitle);
          else embed.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeId)}?autoplay=1&playsinline=1&rel=0`;
          embed.title = projectTitle;
        } else {
          if (youtube) youtube.stop();
          else embed.removeAttribute("src");
          embed.removeAttribute("title");
        }
      }
      if (player && video) {
        player.src = video;
        player.load();
      }
      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      modal.inert = false;
      modal.inert = false;
      document.body.classList.add("modal-open");
      modal.querySelector(".modal-close")?.focus();
      if (video) player?.play().catch(() => {});
      if (isEye) {
        const revision = experienceRevision;
        import("./oeil-spectral.js?v=galerie").then(({ mountSpectralEye }) => {
          if (revision !== experienceRevision) return;
          disposeExperience = mountSpectralEye(experience);
          experience.hidden = false;
          image.hidden = true;
          image.removeAttribute("src");
        }).catch(() => {
          if (revision === experienceRevision && description) {
            description.textContent = "L’animation est momentanément indisponible. L’image de l’œil reste visible.";
          }
        });
      }
    });
  });

  closeButtons.forEach((button) => button.addEventListener("click", close));
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && modal.classList.contains("is-open")) close();
  });
}

function initContactForm() {
  const form = document.querySelector(".contact-form");
  if (!form) return;

  const project = new URLSearchParams(location.search).get("projet");
  const message = form.elements.namedItem("message");
  const context = ["La Rosalie", "Bureau végétal", "Logo animé", "Coin musique", "The Wrong Ice Is Melting", "Tatou", "Fidélisation"].includes(project)
    ? `Je vous contacte après avoir découvert « ${project} ».`
    : "";
  if (context && !message.value) message.value = `${context}\n\n`;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submit = form.querySelector(".form-submit");
    if (submit?.disabled) return;
    const requiredFields = form.querySelectorAll("[required]");
    let valid = true;

    requiredFields.forEach((field) => {
      const row = field.closest(".form-row");
      const isEmailValid =
        field.type !== "email" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value);
      const value = field.value.trim();
      const agrees = field !== message || value !== context;
      const isValid = field.type === "checkbox" ? field.checked : value && isEmailValid && agrees;

      if (row) row.classList.toggle("has-error", !isValid);
      field.setAttribute("aria-invalid", String(!isValid));
      if (!isValid) valid = false;
    });

    const status = form.querySelector(".form-status");
    status.classList.remove("is-error", "is-success");
    if (!valid) {
      status.textContent = "Vérifiez les champs obligatoires avant l’envoi.";
      status.classList.add("is-error");
      const first=form.querySelector('[aria-invalid="true"]');
      first?.focus();
      return;
    }

    const originalSubmitHtml = submit?.innerHTML;
    status.textContent = "";
    if (submit) {
      submit.disabled = true;
      submit.textContent = "Envoi en cours…";
    }

    const formData = new FormData(form);
    formData.set("_url", window.location.href);
    const payload = Object.fromEntries(formData.entries());

    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();
      if (!response.ok || result?.success === false || result?.success === "false") {
        throw new Error("Form submission failed");
      }

      status.textContent =
        "Merci ! Votre message a bien été envoyé.";
      status.classList.add("is-success");
      form.reset();
    } catch (error) {
      status.textContent =
        "L’envoi n’a pas abouti. Vous pouvez réessayer ou écrire directement à paul.fourton.pro@gmail.com.";
      status.classList.add("is-error");
    } finally {
      if (submit) {
        submit.disabled = false;
        submit.innerHTML = originalSubmitHtml;
      }
    }
  });
}
