import React, { useRef, useEffect, useState } from "react";

const AwardsAchievements: React.FC = () => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const certificates: Array<{ type: 'image'; src: string } | { type: 'pdf'; src: string; label: string }> = [
    { type: 'image', src: "https://socialfoundationindia.org/wp-content/uploads/2026/03/C3.jpeg" },
    { type: 'image', src: "https://socialfoundationindia.org/wp-content/uploads/2026/03/C2.jpeg" },
    { type: 'image', src: "https://socialfoundationindia.org/wp-content/uploads/2026/03/C1.jpeg" },
    { type: 'image', src: "https://socialfoundationindia.org/wp-content/uploads/2026/03/C4.jpeg" },
    { type: 'pdf', src: "/british-council-certificate.pdf", label: "British Council Certificate" },
  ];

  useEffect(() => {
    const container = scrollRef.current;
    let interval: NodeJS.Timeout;

    const handleScroll = () => {
      if (!container) return;

      const { scrollLeft, clientWidth } = container;
      const slideWidth = clientWidth + 24;
      const index = Math.round(scrollLeft / slideWidth);

      setActiveIndex(index);
    };

    if (container) {
      container.addEventListener("scroll", handleScroll);
    }

    const startAutoSlide = () => {
      if (window.innerWidth < 768) {
        interval = setInterval(() => {
          if (!container) return;

          const { scrollLeft, scrollWidth, clientWidth } = container;

          if (scrollLeft + clientWidth >= scrollWidth - 24) {
            container.scrollTo({ left: 0, behavior: "smooth" });
          } else {
            container.scrollBy({
              left: clientWidth + 24,
              behavior: "smooth"
            });
          }
        }, 4000);
      }
    };

    startAutoSlide();

    return () => {
      clearInterval(interval);
      if (container) {
        container.removeEventListener("scroll", handleScroll);
      }
    };
  }, []);

  const goToSlide = (index: number) => {
    if (!scrollRef.current) return;

    const { clientWidth } = scrollRef.current;

    scrollRef.current.scrollTo({
      left: index * (clientWidth + 24),
      behavior: "smooth"
    });

    setActiveIndex(index);
  };

  return (
    <section className="py-12 bg-gray-50 dark:bg-slate-900 font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header */}
        <div className="text-center mb-12">
          <span className="inline-block px-4 py-1.5 rounded-full bg-brand-gold/10 text-brand-gold text-[10px] font-black uppercase tracking-[0.2em] mb-4">
            Recognition
          </span>

          <h2 className="text-3xl lg:text-5xl font-black text-brand-blue dark:text-white mb-6 tracking-tight">
            Awards & <span className="text-brand-gold">Achievements</span>
          </h2>

          <p className="text-lg text-gray-600 dark:text-gray-400 font-medium max-w-2xl mx-auto leading-relaxed">
            Our dedication to excellence has been recognized by leading organizations in the education sector.
          </p>
        </div>

        {/* Slider */}
        <div className="relative">
          <div
            ref={scrollRef}
            className="flex overflow-x-auto md:grid md:grid-cols-2 lg:grid-cols-4 gap-6 pb-4 snap-x snap-mandatory scroll-smooth [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
          >
            {certificates.map((cert, index) => (
              <div
                key={index}
                className="bg-white dark:bg-slate-800 p-4 rounded-[2rem] shadow-sm border border-gray-100 dark:border-slate-700 hover:shadow-2xl hover:-translate-y-2 transition-all duration-300 flex flex-col items-center w-full md:w-auto snap-center shrink-0"
              >
                <div className="w-full aspect-[4/3] rounded-2xl overflow-hidden bg-gray-100 dark:bg-slate-700">
                  {cert.type === 'pdf' ? (
                    <a
                      href={cert.src}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full h-full flex flex-col items-center justify-center gap-3 hover:bg-gray-200 dark:hover:bg-slate-600 transition-colors duration-300 p-4"
                    >
                      <svg className="w-12 h-12 text-red-500" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm4 18H6V4h7v5h5v11zM9 13h2v2H9v-2zm0 4h6v-1.5H9V17zm4-8H9V7.5h4V9z"/>
                      </svg>
                      <span className="text-sm font-semibold text-gray-700 dark:text-gray-300 text-center">
                        {cert.label}
                      </span>
                      <span className="text-xs text-brand-blue dark:text-blue-400 font-medium">
                        Click to view →
                      </span>
                    </a>
                  ) : (
                    <img
                      src={cert.src}
                      alt={`Certificate ${index + 1}`}
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                    />
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Pagination Dots */}
          <div className="flex justify-center mt-6 gap-3 md:hidden">
            {certificates.map((_, index) => (
              <button
                key={index}
                onClick={() => goToSlide(index)}
                className={`w-3 h-3 rounded-full transition-all duration-300 ${
                  activeIndex === index
                    ? "bg-brand-gold scale-110"
                    : "bg-gray-300 dark:bg-gray-600"
                }`}
              />
            ))}
          </div>
        </div>

      </div>
    </section>
  );
};

export default AwardsAchievements;