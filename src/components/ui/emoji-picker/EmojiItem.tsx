import React from 'react';
import Image from 'next/image';

import type * as Types from '@/types';

interface EmojiItemProps {
  emoji: Types.Emoji;
  onEmojiSelect?: (code: string, full: string) => void;
}

const EmojiItem: React.FC<EmojiItemProps> = React.memo(({ emoji, onEmojiSelect }) => {
  const handleClick = () => {
    onEmojiSelect?.(emoji.code, `:${emoji.code}:`);
  };

  return (
    <div
      className="flex items-center justify-center cursor-pointer border-r border-b border-border-subtle hover:shadow-[inset_0_0_0_1px_var(--main-color)]"
      onMouseDown={(e) => e.preventDefault()}
      onClick={handleClick}
    >
      <Image src={emoji.path} alt="emoji" width={19} height={19} loading="lazy" draggable="false" />
    </div>
  );
});

EmojiItem.displayName = 'EmojiItem';

export default EmojiItem;
