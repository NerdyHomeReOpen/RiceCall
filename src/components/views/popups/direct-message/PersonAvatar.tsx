import React from 'react';
import Image from 'next/image';

import type * as Types from '@/types';

import { DEFAULT_USER_AVATAR_URL } from '@/constants';

interface PersonAvatarProps {
  // undefined while the person is not known yet; null is somebody without a picture.
  avatarUrl: Types.User['avatarUrl'] | undefined;
  alt: string;
  isGray?: boolean;
  onClick: () => void;
}

const PersonAvatar: React.FC<PersonAvatarProps> = React.memo(({ avatarUrl, alt, isGray = false, onClick }) => (
  <div className={`shrink-0 w-[120px] h-[120px] p-[10px] cursor-pointer bg-[url('/im/logoframe.png')] bg-no-repeat ${isGray ? 'grayscale' : ''}`} onClick={onClick}>
    {avatarUrl !== undefined && <Image src={avatarUrl || DEFAULT_USER_AVATAR_URL} alt={alt} width={100} height={100} loading="lazy" draggable="false" />}
  </div>
));

PersonAvatar.displayName = 'PersonAvatar';

export default PersonAvatar;
