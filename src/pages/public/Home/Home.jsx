// Vista: Home.js
// Página de inicio con carrusel estructural y ofertas dinámicas reubicadas

import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import Slider from "react-slick";
import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";
import useAuth from "../../../hooks/useAuth";
import offerService from "../../../services/OfferService";
import styles from "./Home.module.css";

const OfferCard = ({ offer, onSelect }) => {
  const imagenUrl = offer.imageUrl || "";
  const textoTitulo = offer.title || "Promoción Especial";
  const textoDescuento = offer.discount ? `-${offer.discount}%` : "Oferta";

  return (
    <div
      onClick={() => onSelect(offer)}
      className={styles.offerCard}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = "translateY(-4px)";
        e.currentTarget.style.boxShadow = "0 12px 30px rgba(0,0,0,0.12)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = "translateY(0px)";
        e.currentTarget.style.boxShadow = "0 6px 20px rgba(0,0,0,0.06)";
      }}
    >
      {/* Imagen de fondo */}
      {imagenUrl && (
        <img
          src={imagenUrl}
          alt={textoTitulo}
          className={styles.offerCardImage}
        />
      )}

      {/* Degradado negro inferior para legibilidad */}
      <div className={styles.offerCardGradient} />

      {/* Bloque de Información Fijo en la Base */}
      <div className={styles.offerCardInfo}>
        {/* Etiqueta / Badge del Descuento */}
        <span className={styles.offerCardBadge}>{textoDescuento}</span>

        {/* Título de la Oferta */}
        <h3 className={styles.offerCardTitle}>{textoTitulo}</h3>
      </div>
    </div>
  );
};

// 1 imagen en móvil, 2 en tablet y 3 en escritorio
const getCarouselSlidesToShow = () => {
  if (window.matchMedia("(max-width: 600px)").matches) return 1;
  if (window.matchMedia("(max-width: 1024px)").matches) return 2;
  return 3;
};

const Home = () => {
  const navigate = useNavigate();
  const { user, role, logout } = useAuth();

  const [offers, setOffers] = useState([]);
  const [loadingOffers, setLoadingOffers] = useState(true);
  const [selectedOffer, setSelectedOffer] = useState(null);
  // Si el sistema pide reducir el movimiento, el carrusel no avanza solo
  const [reduceMotion] = useState(
    () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
  );

  // Imágenes visibles según el ancho. Se calcula aquí porque la opción
  // "responsive" de react-slick 0.31 solo reacciona al redimensionar y no
  // al cargar la página, así que en un móvil nunca se aplicaba.
  const [slidesToShow, setSlidesToShow] = useState(getCarouselSlidesToShow);

  useEffect(() => {
    const queries = ["(max-width: 600px)", "(max-width: 1024px)"].map((q) =>
      window.matchMedia(q),
    );
    const update = () => setSlidesToShow(getCarouselSlidesToShow());
    queries.forEach((mq) => mq.addEventListener("change", update));
    return () =>
      queries.forEach((mq) => mq.removeEventListener("change", update));
  }, []);

  // Lógica de validación temporal exacta sanitizada para evitar fallos de zona horaria
  const isEnVigor = (offer) => {
    if (!offer.active) return false;

    const now = new Date();

    const parseLocalDate = (dateStr) => {
      if (!dateStr) return null;
      const d = new Date(dateStr);
      return isNaN(d.getTime()) ? null : d;
    };

    const start = parseLocalDate(offer.startDate);
    const end = parseLocalDate(offer.endDate);

    if (start && now < start) return false;
    if (end && now > end) return false;

    return true;
  };

  useEffect(() => {
    const fetchOffers = async () => {
      try {
        setLoadingOffers(true);
        const response = await offerService.getAllOffers();

        if (response.success && response.offers) {
          // Filtrar únicamente las ofertas que están activas y en vigor según la fecha actual
          const validOffers = response.offers.filter(isEnVigor);
          setOffers(validOffers);
        }
      } catch (error) {
        console.error("Error al cargar las ofertas en el Home:", error);
      } finally {
        setLoadingOffers(false);
      }
    };

    fetchOffers();
  }, []);

  const carouselSlides = [
    {
      src: "/media/carrusel1.webp",
      alt: "Carne estofada y glaseada en una cazuela de barro",
    },
    {
      src: "/media/carrusel2.webp",
      alt: "Fideos salteados con cebollino en un cuenco verde",
    },
    {
      src: "/media/carrusel3.webp",
      alt: "Empanadillas recién hechas espolvoreadas con harina",
    },
    {
      src: "/media/carrusel4.webp",
      alt: "Ostra en tempura sobre fideos crujientes",
    },
    {
      src: "/media/carrusel5.webp",
      alt: "Lonchas de cerdo ahumado en una vaporera de bambú",
    },
    {
      src: "/media/carrusel6.webp",
      alt: "Huevo al vapor con almejas",
    },
  ];

  // Tira continua y sin flechas (se salían de la pantalla)
  const sliderSettings = {
    arrows: false,
    dots: false,
    infinite: true,
    speed: 5000,
    cssEase: "linear",
    slidesToShow,
    slidesToScroll: 1,
    autoplay: !reduceMotion,
    autoplaySpeed: 100,
    pauseOnHover: false,
    pauseOnFocus: false,
    pauseOnDotsHover: false,
  };

  const goToMenu = () => {
    if (user) {
      navigate("/dashboard?section=preview-menu");
    } else {
      navigate("/menu");
    }
  };

  const goToReservation = () => {
    setSelectedOffer(null);
    const reservePath = "/dashboard?section=reservas";
    if (user) {
      if (role === "admin") {
        navigate("/dashboard?section=admin-reservas");
      } else {
        navigate(reservePath);
      }
    } else {
      navigate(`/login?next=${encodeURIComponent(reservePath)}`);
    }
  };

  return (
    <div className="editorial-shell">
      {/* SECCIÓN HERO */}
      <section className="home-hero editorial-frame">
        <div className="home-hero-copy">
          <p className="editorial-kicker">Cocina fusión · Madrid</p>
          <h1 className="home-title editorial-serif">Tsinghe Cocina Fusión</h1>
          <p className="home-lede">
            Una experiencia de mesa serena, precisa y contemporánea, donde la
            cocina china se presenta con ritmo editorial y producto cuidado.
          </p>

          <div className="home-actions">
            <button onClick={goToMenu} className="editorial-button">
              Ver menú
            </button>
            <button onClick={goToReservation} className="editorial-button">
              Reservar mesa
            </button>
            {!user && (
              <button
                onClick={() =>
                  navigate(
                    `/login?next=${encodeURIComponent(
                      "/dashboard?section=reservas",
                    )}`,
                  )
                }
                className="editorial-button"
              >
                Iniciar sesión
              </button>
            )}
          </div>
        </div>

        <div className="home-hero-visual">
          <div className="home-hero-video-wrapper" aria-hidden="true">
            <video
              className="home-hero-video-bg"
              autoPlay
              poster="/media/hero-vertical.webp"
              muted
              loop
              playsInline
            >
              <source src="/media/hero-vertical.mp4" type="video/mp4" />
            </video>
            <div className="editorial-photo">
              <video
                className="home-hero-video-fg"
                autoPlay
                poster="/media/hero-vertical.webp"
                muted
                loop
                playsInline
              >
                <source src="/media/hero-vertical.mp4" type="video/mp4" />
              </video>
            </div>
          </div>
        </div>
      </section>

      {/* SECCIÓN MÁXIMAS RESTAURANTE */}
      <section className="editorial-section editorial-frame">
        <div className="editorial-grid-3">
          <article className="editorial-cell">
            <p className="editorial-kicker">Producto</p>
            <h3>Origen y precisión</h3>
            <p>
              Recetas de inspiración china preparadas con ingredientes cuidados
              y una presentación limpia.
            </p>
          </article>

          <article className="editorial-cell">
            <p className="editorial-kicker">Sala</p>
            <h3>Calma y ritmo</h3>
            <p>
              Un ambiente sobrio para compartir sin ruido visual, pensado para
              que la comida tenga presencia.
            </p>
          </article>

          <article className="editorial-cell">
            <p className="editorial-kicker">Reserva</p>
            <h3>Mesa sin fricción</h3>
            <p>
              Reserva online, consulta disponibilidad y gestiona tus datos desde
              un panel simple.
            </p>
          </article>
        </div>
      </section>

      {/* 1. CARRUSEL DE IMÁGENES */}
      <section
        className={`editorial-section editorial-frame ${styles.carouselSection}`}
      >
        <div className={`home-carousel-wrapper ${styles.carouselWrapper}`}>
          <Slider {...sliderSettings} className="home-carousel">
            {carouselSlides.map((slide, index) => (
              <div
                key={index}
                className={`home-carousel-slide ${styles.carouselSlide}`}
              >
                <div className={styles.carouselSlideInner}>
                  <div className={styles.carouselImageFrame}>
                    <img
                      src={slide.src}
                      alt={slide.alt}
                      loading="lazy"
                      decoding="async"
                      className={styles.carouselImage}
                    />
                  </div>
                </div>
              </div>
            ))}
          </Slider>
        </div>
      </section>

      {/* 2. SECCIÓN DE OFERTAS DINÁMICAS */}
      {!loadingOffers && offers.length > 0 && (
        <section
          className={`editorial-section editorial-frame ${styles.offersSection}`}
        >
          <p className={`editorial-kicker ${styles.offersKicker}`}>
            Experiencias de temporada
          </p>
          <h2 className={`editorial-serif ${styles.offersHeading}`}>
            Promociones Activas
          </h2>

          <div className={styles.offersGrid}>
            {offers.map((offer) => (
              <OfferCard
                key={offer.id}
                offer={offer}
                onSelect={(o) => setSelectedOffer(o)}
              />
            ))}
          </div>
        </section>
      )}

      {/* 3. SECCIÓN INTERMEDIA DE REDIRECCIÓN */}
      <section className="editorial-section editorial-frame">
        <div className="editorial-grid-2">
          <article className="editorial-cell">
            <p className="editorial-kicker">Carta</p>
            <h3>Platos, alérgenos y disponibilidad</h3>
            <p>
              Explora la carta completa con filtros por alérgenos y acceso claro
              a cada categoría.
            </p>
            <div className="home-actions">
              <button onClick={goToMenu} className="editorial-button">
                Ver menú
              </button>
            </div>
          </article>

          <article className="editorial-cell">
            <p className="editorial-kicker">Mesa</p>
            <h3>Reserva en el momento adecuado</h3>
            <p>
              Accede a tu cuenta para reservar y mantener tus próximas visitas
              organizadas.
            </p>
            <div className="home-actions">
              <button onClick={goToReservation} className="editorial-button">
                Reservar ahora
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* SECCIÓN SEGUNDO VIDEO INFERIOR */}
      <section className="editorial-section editorial-frame home-access-section">
        <div className="home-access-video-wrapper" aria-hidden="true">
          <video
            className="home-access-video-bg"
            autoPlay
            poster="/media/sentados.webp"
            muted
            loop
            playsInline
          >
            <source src="/media/sentados.mp4" type="video/mp4" />
          </video>
          <div className="home-access-video-overlay" />
        </div>

        <div className={`home-access-content ${styles.accessContent}`}>
          <p className="editorial-kicker">Acceso</p>
          <h2 className={`editorial-serif ${styles.accessHeading}`}>
            {user
              ? `Bienvenido, ${(user?.displayName || "").split(" ")[0]}`
              : "Listo para sentarte a la mesa"}
          </h2>

          {user ? (
            <div className="home-actions">
              <button onClick={logout} className="editorial-button">
                Cerrar sesión
              </button>
            </div>
          ) : (
            <div className="home-actions">
              <Link to="/login" className="editorial-button">
                Iniciar sesión
              </Link>
              <Link to="/register" className="editorial-button">
                Registrarse
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* POP-UP / MODAL DETALLE DE OFERTA */}
      {selectedOffer && (
        <div
          onClick={() => setSelectedOffer(null)}
          className={styles.modalOverlay}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={styles.modalCard}
          >
            {selectedOffer.imageUrl && (
              <div className={styles.modalImageWrap}>
                <img
                  src={selectedOffer.imageUrl}
                  alt={selectedOffer.title}
                  className={styles.modalImage}
                />
                <button
                  onClick={() => setSelectedOffer(null)}
                  className={styles.modalClose}
                >
                  ✕
                </button>
              </div>
            )}

            <div className={styles.modalBody}>
              <span className={styles.modalBadge}>
                {selectedOffer.discount
                  ? `-${selectedOffer.discount}%`
                  : "Oferta"}
              </span>

              <h2 className={styles.modalTitle}>
                {selectedOffer.title || "Promoción Especial"}
              </h2>

              <p className={styles.modalDescription}>
                {selectedOffer.description || "Sin descripción disponible."}
              </p>

              <button
                onClick={goToReservation}
                className={`editorial-button ${styles.modalButton}`}
              >
                Aprovechar Oferta
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Home;
