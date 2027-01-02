import React, { useEffect, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type { ApiFailure } from '@/shared/http';
import { SEARCH_QUERY_MAX_LENGTH } from '@/shared/limits';

import type * as Types from '@/types';
import { RelationStatus } from '@/types';

import * as ipc from '@/main/ipc';

import { openApplyFriend } from '@/actions';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';
import { useAppSelector } from '@/hooks/useStore';

import { showFailure } from '@/utils/show-failure';

type SearchRefusal = 'user-not-found' | 'user-is-friend' | 'cannot-add-yourself';
type SearchUserPopupProps = Types.PopupProps<'searchUser'>;

const SearchUserPopup: React.FC<SearchUserPopupProps> = React.memo(({ id }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);

  const user = useAppSelector(
    (state) => ({
      userId: state.user.data.userId,
    }),
    shallowEqual,
  );

  const [query, setQuery] = useState<string>('');
  const [error, setError] = useState<SearchRefusal | null>(null);
  const canSubmit = query.trim().length > 0;

  const fail = (failure: ApiFailure) => {
    showFailure(failure);
    return false;
  };

  const refuse = (reason: SearchRefusal) => {
    setError(reason);
    return false;
  };

  const searchUser = async (query: string): Promise<boolean> => {
    const searchResult = await ipc.api.searchUser({ query });
    if (!searchResult.ok) return fail(searchResult.error);
    const target = searchResult.data[0];
    if (!target) return refuse('user-not-found');
    const friendResult = await ipc.api.fetchFriend({ userId: user.userId, targetId: target.userId });
    if (!friendResult.ok) return fail(friendResult.error);
    if (friendResult.data?.properties.relationStatus === RelationStatus.Friend) return refuse('user-is-friend');
    if (target.userId === user.userId) return refuse('cannot-add-yourself');
    await openApplyFriend(user.userId, target.userId);
    return true;
  };

  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
  };

  const handleNextButtonClick = () => {
    if (!canSubmit) return;
    submitAndClose(() => searchUser(query));
  };

  const handleQueryKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) handleNextButtonClick();
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  useEffect(() => {
    setError(null);
  }, [query]);

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="dialog-form">
          <div className="label">{t('please-input-user-account')}</div>
          <input name="search-query" className="field" type="text" value={query} maxLength={SEARCH_QUERY_MAX_LENGTH} onChange={handleQueryChange} onKeyDown={handleQueryKeyDown} required />
          {error && <div className="label text-text-popup-error">{`(${t(error)})`}</div>}
        </div>
      </div>
      <div className="popup-footer large">
        <div className={`button ${!canSubmit ? 'disabled' : ''}`} onClick={handleNextButtonClick}>
          {t('next')}
        </div>
        <div className="button min-w-[65px]" onClick={handleCloseButtonClick}>
          {t('cancel')}
        </div>
      </div>
    </div>
  );
});

SearchUserPopup.displayName = 'SearchUserPopup';

export default SearchUserPopup;
