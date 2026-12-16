import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context';
import { formatDots } from '../dates';

export function ModalHost() {
  const { modal, cancelModal, confirmDeleteDay, confirmDeleteStore, confirmImport, resolveUnsaved, copyAgain } = useApp();
  const dialogRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    setCanShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function');
  }, []);

  useEffect(() => {
    if (!modal) return;
    if (modal.kind === 'copy') {
      areaRef.current?.focus();
      areaRef.current?.select();
      return;
    }
    dialogRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
  }, [modal]);

  if (!modal) return null;
  const copyTextValue = modal.kind === 'copy' ? modal.text : '';

  return (
    <div
      className="backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && modal.kind !== 'unsaved') cancelModal();
      }}
    >
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title" ref={dialogRef}>
        {modal.kind === 'unsaved' ? (
          <>
            <h2 id="dialog-title">Сохранить изменения?</h2>
            <p>За {formatDots(modal.from)} есть несохранённые числа. Если уйти без сохранения, этот день в истории не обновится.</p>
            <div className="stack">
              <button type="button" className="btn btn-ghost" onClick={cancelModal}>
                Отмена
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => resolveUnsaved('discard')}>
                Не сохранять
              </button>
              <button type="button" className="btn btn-primary" onClick={() => resolveUnsaved('save')}>
                Сохранить
              </button>
            </div>
          </>
        ) : null}

        {modal.kind === 'delete-day' ? (
          <>
            <h2 id="dialog-title">Удалить запись?</h2>
            <p>День {formatDots(modal.date)} исчезнет из истории. Это нельзя отменить.</p>
            <div className="stack">
              <button type="button" className="btn btn-danger" onClick={confirmDeleteDay}>
                Удалить
              </button>
              <button type="button" className="btn btn-primary" onClick={cancelModal}>
                Отмена
              </button>
            </div>
          </>
        ) : null}

        {modal.kind === 'delete-store' ? (
          <>
            <h2 id="dialog-title">Удалить магазин?</h2>
            <p>
              «{modal.name}» исчезнет из справочника. В уже сохранённых днях название и числа останутся.
              {modal.unsavedOnly ? ' Несохранённые числа за сегодня пропадут.' : ''}
            </p>
            <div className="stack">
              <button type="button" className="btn btn-danger" onClick={confirmDeleteStore}>
                Удалить
              </button>
              <button type="button" className="btn btn-primary" onClick={cancelModal}>
                Отмена
              </button>
            </div>
          </>
        ) : null}

        {modal.kind === 'import' ? (
          <>
            <h2 id="dialog-title">Заменить данные копией?</h2>
            <p>
              В файле {modal.storeCount} {modal.storeCount === 1 ? 'магазин' : 'магазинов'} и {modal.dayCount}{' '}
              сохранённых дней. Текущий справочник и история на этом устройстве будут заменены.
            </p>
            {modal.storeCount === 0 && modal.dayCount === 0 ? <p>Копия пустая.</p> : null}
            <div className="stack">
              <button type="button" className="btn btn-danger" onClick={confirmImport}>
                Заменить данные
              </button>
              <button type="button" className="btn btn-primary" onClick={cancelModal}>
                Отмена
              </button>
            </div>
          </>
        ) : null}

        {modal.kind === 'copy' ? (
          <>
            <h2 id="dialog-title">Текст готов</h2>
            <p>Буфер обмена недоступен. Выделите список и скопируйте его или отправьте в мессенджер.</p>
            <textarea ref={areaRef} readOnly value={copyTextValue} aria-label="Текст списка размещений" />
            <div className="stack">
              <button type="button" className="btn btn-primary" onClick={() => void copyAgain()}>
                Скопировать
              </button>
              {canShare ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    void navigator.share({ text: copyTextValue }).then(() => cancelModal()).catch(() => undefined);
                  }}
                >
                  Отправить
                </button>
              ) : null}
              <button type="button" className="btn btn-ghost" onClick={cancelModal}>
                Закрыть
              </button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
