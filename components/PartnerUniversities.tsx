import React, { useState } from "react";

const universities = [
  {
    name: "ICN Business School",
    url: "https://icn-artem.com/en/international/",
    logo: "https://icn-artem.com/wp-content/uploads/2021/03/logo-icn.png",
    initials: "ICN",
    country: "France",
  },
  {
    name: "Walbrook Institute London",
    url: "https://www.walbrook.ac.uk",
    logo: "https://www.walbrook.ac.uk/wp-content/uploads/2022/08/walbrook-logo.png",
    initials: "WI",
    country: "UK",
  },
  {
    name: "Heriot-Watt University",
    url: "https://www.hw.ac.uk",
    logo: "https://www.hw.ac.uk/img/layout/logo.svg",
    initials: "HW",
    country: "UK",
  },
  {
    name: "Global College Malta",
    url: "https://www.gcm.edu.mt",
    logo: "https://www.gcm.edu.mt/wp-content/uploads/2021/01/gcm-logo.png",
    initials: "GCM",
    country: "Malta",
  },
  {
    name: "GBS Malta",
    url: "https://www.gbs.edu.mt",
    logo: "https://www.gbs.edu.mt/wp-content/uploads/2020/09/gbs-logo.png",
    initials: "GBS",
    country: "Malta",
  },
  {
    name: "University of West Scotland London",
    url: "https://www.uwslondon.ac.uk",
    logo: "https://www.uwslondon.ac.uk/wp-content/uploads/2022/01/uws-london-logo.png",
    initials: "UWS",
    country: "UK",
  },
  {
    name: "Manipal Dubai",
    url: "https://manipaldubai.com",
    logo: "https://manipaldubai.com/wp-content/uploads/2021/01/manipal-logo.png",
    initials: "MD",
    country: "UAE",
  },
  {
    name: "Wrexham University",
    url: "https://www.wrexham.ac.uk",
    logo: "https://www.wrexham.ac.uk/assets/images/logo.svg",
    initials: "WU",
    country: "UK",
  },
  {
    name: "Bath Spa University",
    url: "https://www.bathspa.ac.uk",
    logo: "https://www.bathspa.ac.uk/media/bathspa/images/logo.svg",
    initials: "BSU",
    country: "UK",
  },
];

const LogoCard: React.FC<{ uni: typeof universities[0] }> = ({ uni }) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <a
      href={uni.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex flex-col items-center justify-between gap-3 bg-white dark:bg-slate-800 rounded-2xl p-5 border border-gray-100 dark:border-slate-700 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 min-h-[140px]"
    >
      <div className="flex-1 flex items-center justify-center w-full">
        {imgFailed ? (
          <div className="w-16 h-16 rounded-full bg-brand-blue flex items-center justify-center">
            <span className="text-white font-black text-sm tracking-tight">
              {uni.initials}
            </span>
          </div>
        ) : (
          <img
            src={uni.logo}
            alt={`${uni.name} logo`}
            className="max-h-16 max-w-[140px] object-contain filter group-hover:brightness-90 transition-all duration-300"
            onError={() => setImgFailed(true)}
          />
        )}
      </div>
      <div className="text-center">
        <p className="text-xs font-semibold text-gray-700 dark:text-gray-300 leading-snug line-clamp-2">
          {uni.name}
        </p>
        <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-0.5">
          {uni.country}
        </p>
      </div>
    </a>
  );
};

const PartnerUniversities: React.FC = () => {
  return (
    <section className="py-16 bg-white dark:bg-slate-900 font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header */}
        <div className="text-center mb-12">
          <span className="inline-block px-4 py-1.5 rounded-full bg-brand-blue/10 text-brand-blue dark:text-blue-400 text-[10px] font-black uppercase tracking-[0.2em] mb-4">
            Global Network
          </span>
          <h2 className="text-3xl lg:text-5xl font-black text-brand-blue dark:text-white mb-4 tracking-tight">
            Our Partner <span className="text-brand-gold">Universities</span>
          </h2>
          <p className="text-lg text-gray-600 dark:text-gray-400 font-medium max-w-2xl mx-auto leading-relaxed">
            We collaborate with top-ranked institutions across the globe to bring you world-class education pathways.
          </p>
        </div>

        {/* Logo Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {universities.map((uni) => (
            <LogoCard key={uni.name} uni={uni} />
          ))}
        </div>

        {/* Bottom CTA */}
        <div className="text-center mt-10">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Interested in studying at one of our partner institutions?{" "}
            <a
              href="#contact"
              className="text-brand-blue dark:text-blue-400 font-semibold hover:underline"
            >
              Get in touch with our counselors
            </a>
          </p>
        </div>
      </div>
    </section>
  );
};

export default PartnerUniversities;
