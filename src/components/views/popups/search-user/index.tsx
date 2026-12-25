import React, { useEffect, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type { ApiFailure } from '@/shared/http';

import type * as Types from '@/types';
import { RelationStatus } from '@/types';

import * as ipc from '@/main/ipc';

import { openApplyFriend } from '@/actions';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';
import { useAppSelector } from '@/hooks/useStore';

import { showFailure } from '@/utils/show-failure';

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
  const [error, setError] = useState<string | null>(null);
  const canSubmit = query.trim().length > 0;

  const fail = (failure: ApiFailure) => {
    showFailure(failure);
    return false;
  };

  const refuse = (reason: string) => {
    setError(reason);
    return false;
  };

  const searchUser = async (query: string): Promise<boolean> => {
    const searchResult = await ipc.api.searchUser({ query });
    if (!searchResult.ok) return fail(searchResult.error);
    const target = searchResult.data[0];
    if (!target) return refuse(t('user-not-found'));
    const friendResult = await ipc.api.fetchFriend({ userId: user.userId, targetId: target.userId });
    if (!friendResult.ok) return fail(friendResult.error);
    if (friendResult.data?.properties.relationStatus === RelationStatus.Friend) return refuse(t('user-is-friend'));
    if (target.userId === user.userId) return refuse(t('cannot-add-yourself'));
    await openApplyFriend(user.userId, target.userId);
    return true;
  };

  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
  };

  const handleConfirmButtonClick = () => {
    if (!canSubmit) return;
    submitAndClose(() => searchUser(query));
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
        <div className="dialog-content">
          <div className="input-box col relative">
            <div className="label">{t('please-input-user-account')}</div>
            <input name="search-query" type="text" value={query} onChange={handleQueryChange} required />
            {error && <div className="error-text absolute top-[26px] right-[5px]">{`(${t(error)})`}</div>}
          </div>
        </div>
      </div>
      <div className="popup-footer">
        <div className={`button ${!canSubmit ? 'disabled' : ''}`} onClick={handleConfirmButtonClick}>
          {t('confirm')}
        </div>
        <div className="button" onClick={handleCloseButtonClick}>
          {t('cancel')}
        </div>
      </div>
    </div>
  );
});

SearchUserPopup.displayName = 'SearchUserPopup';

export default SearchUserPopup;
