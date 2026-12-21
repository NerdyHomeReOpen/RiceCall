import React, { useEffect, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';
import { RelationStatus } from '@/types';

import * as ipc from '@/main/ipc';

import { openApplyFriend } from '@/actions';

import { useAppSelector } from '@/hooks/useStore';
import { useApiRequest } from '@/hooks/useApiRequest';

import Logger from '@/utils/logger';

type SearchUserPopupProps = Types.PopupProps<'searchUser'>;

const SearchUserPopup: React.FC<SearchUserPopupProps> = React.memo(({ id }) => {
  const { t } = useTranslation();
  const { request } = useApiRequest();

  const user = useAppSelector(
    (state) => ({
      userId: state.user.data.userId,
    }),
    shallowEqual,
  );

  const [query, setQuery] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const canSubmit = query.trim().length > 0;

  const searchUser = (query: string) => {
    ipc.api
      .searchUser({ query })
      .then((users) => {
        const target = users[0];

        if (!target) {
          setError(t('user-not-found'));
          return;
        }

        // Wrapped because null already means "not a friend"; a failed check must not go on to the friend request.
        request(async () => ({ friend: await ipc.api.fetchFriend({ userId: user.userId, targetId: target.userId }) })).then((result) => {
          if (!result) return;
          const { friend } = result;

          if (friend && friend.properties.relationStatus === RelationStatus.Friend) setError(t('user-is-friend'));
          else if (target.userId === user.userId) setError(t('cannot-add-yourself'));
          else {
            openApplyFriend(user.userId, target.userId).then(() => {
              ipc.popup.close(id);
            });
          }
        });
      })
      .catch((e: unknown) => {
        new Logger('SEARCH_USER').warn(`Failed to search user: ${e instanceof Error ? e.message : String(e)}`);
        setError(t('user-not-found'));
      });
  };

  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
  };

  const handleConfirmButtonClick = () => {
    if (!canSubmit) return;
    searchUser(query);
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
