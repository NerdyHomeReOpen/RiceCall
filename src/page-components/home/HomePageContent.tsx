import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import { ANNOUNCEMENT_SLIDE_INTERVAL } from '@/constants';

import { useAppSelector } from '@/hooks/useStore';

import ServerList from './ServerList';

interface HomePageContentProps {
  onAnnouncementSelect: (announcement: Types.Announcement) => void;
}

const HomePageContent: React.FC<HomePageContentProps> = React.memo(({ onAnnouncementSelect }) => {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const announcements = useAppSelector((state) => state.announcements.data, shallowEqual);
  const recommendServers = useAppSelector((state) => state.recommendServers.data, shallowEqual);
  const [selectedAnnouncementIndex, setSelectedAnnouncementIndex] = useState<number>(0);
  const sortedAnnouncements = [...announcements].sort((a, b) => b.publishedAt - a.publishedAt);
  const filteredRecommendServers = recommendServers.filter((server) => !server.tags.includes('official'));
  const filteredOfficialServers = recommendServers.filter((server) => server.tags.includes('official'));

  const handleNextAnnouncementButtonClick = () => {
    setSelectedAnnouncementIndex((prev) => (prev + 1) % sortedAnnouncements.length);
  };

  const handlePreviousAnnouncementButtonClick = () => {
    setSelectedAnnouncementIndex((prev) => (prev === 0 ? sortedAnnouncements.length - 1 : prev - 1));
  };

  useEffect(() => {
    if (!containerRef.current) return;
    const number = selectedAnnouncementIndex % sortedAnnouncements.length;
    const width = containerRef.current.clientWidth;

    containerRef.current.scrollTo({
      left: width * number,
      behavior: 'smooth',
    });
  }, [selectedAnnouncementIndex, sortedAnnouncements]);

  useEffect(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => setSelectedAnnouncementIndex((prev) => (prev + 1) % sortedAnnouncements.length), ANNOUNCEMENT_SLIDE_INTERVAL);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = null;
    };
  }, [sortedAnnouncements]);

  return (
    <>
      <div className="w-full max-w-[900px]">
        <div className="group/banner relative flex aspect-[3/1] overflow-hidden rounded-[5px] transition-all duration-200 ease-[ease-in-out] hover:shadow-soft hover:transform-[scale(1.01)]">
          <div ref={containerRef} className="flex flex-row w-full h-full overflow-x-auto scroll-smooth snap-x snap-mandatory [&::-webkit-scrollbar]:hidden">
            {sortedAnnouncements.length > 0 ? (
              sortedAnnouncements.map((announcement) =>
                announcement.attachmentUrl ? (
                  <div
                    key={announcement.announcementId}
                    className="relative flex flex-col items-center justify-center w-full aspect-[3/1] font-[arial] text-[36px] font-black text-text-color-tertiary text-center bg-banner-background bg-no-repeat bg-center bg-contain"
                    onClick={() => onAnnouncementSelect(announcement)}
                  >
                    <Image src={announcement.attachmentUrl} alt="announcement_attachment" width={1800} height={600} loading="lazy" draggable="false" className="h-full w-full object-contain" />
                  </div>
                ) : (
                  <div
                    key={announcement.announcementId}
                    className="relative flex flex-col items-center justify-center w-full aspect-[3/1] font-[arial] text-[36px] font-black text-text-color-tertiary text-center bg-banner-background bg-no-repeat bg-center bg-contain"
                    onClick={() => onAnnouncementSelect(announcement)}
                  >
                    <Image loading="lazy" src="/ricecall_logo.svg" alt="RiceCall logo" height={80} width={-1} />
                    <span>{announcement.title}</span>
                  </div>
                ),
              )
            ) : (
              <div className="relative flex flex-col items-center justify-center w-full aspect-[3/1] font-[arial] text-[36px] font-black text-text-color-tertiary text-center bg-banner-background bg-no-repeat bg-center bg-contain">
                <Image loading="lazy" src="/ricecall_logo.svg" alt="RiceCall logo" height={80} width={-1} />
              </div>
            )}
          </div>
          {sortedAnnouncements.length > 0 && (
            <>
              <div className="absolute bottom-[5px] left-1/2 flex gap-[8px] px-[10px] py-[5px] rounded-[10px] transform-[translate(-50%)] transition-all duration-200 ease-[ease-in-out]">
                {sortedAnnouncements.map((_, index) => (
                  <nav
                    key={index}
                    className={`flex items-center justify-center h-[8px] aspect-square text-text-inverse border-none rounded-[4px] transition-all duration-200 ease-[ease-in-out] ${index === selectedAnnouncementIndex ? 'w-[16px] bg-text-inverse shadow-soft' : 'w-[8px] bg-overlay-control hover:bg-overlay-control-hover'}`}
                    onClick={() => setSelectedAnnouncementIndex(index)}
                  />
                ))}
              </div>
              <nav
                className="absolute top-1/2 z-10 flex items-center justify-center w-[30px] h-[30px] p-[10px] text-[10px] text-text-inverse cursor-pointer bg-overlay-control border-none rounded-[10px] transition-all duration-200 ease-[ease-in-out] hover:bg-overlay-control-hover group-hover/banner:transform-[translateX(0)] left-[10px] transform-[translateX(-100px)]"
                onClick={handlePreviousAnnouncementButtonClick}
              >
                {'◀'}
              </nav>
              <nav
                className="absolute top-1/2 z-10 flex items-center justify-center w-[30px] h-[30px] p-[10px] text-[10px] text-text-inverse cursor-pointer bg-overlay-control border-none rounded-[10px] transition-all duration-200 ease-[ease-in-out] hover:bg-overlay-control-hover group-hover/banner:transform-[translateX(0)] right-[10px] transform-[translateX(100px)]"
                onClick={handleNextAnnouncementButtonClick}
              >
                {'▶'}
              </nav>
            </>
          )}
        </div>
      </div>
      <div className="w-full max-w-[900px]">
        <ServerList title={t('recommend-server')} servers={filteredRecommendServers} />
      </div>
      <div className="w-full max-w-[900px]">
        <ServerList title={t('official-server')} servers={filteredOfficialServers} />
      </div>
    </>
  );
});

HomePageContent.displayName = 'HomePageContent';

export default HomePageContent;
