import { useCallback, useEffect, useRef, useState } from 'react';
import { baseUI } from './base-ui';

/** Tải dữ liệu bất đồng bộ, có hàm reload và trạng thái lỗi. */
export function useAsync<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const reload = useCallback(async () => {
    try {
      const value = await loaderRef.current();
      setData(value);
      setError(null);
      return value;
    } catch (err) {
      setError(err);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, setData, error, loading, reload };
}

/** Bọc một thao tác gửi lên server: khóa nút khi đang chạy, hiện lỗi chung nếu không xử lý riêng. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const run = useCallback(async <T,>(fn: () => Promise<T>, onError?: (err: unknown) => boolean | void): Promise<T | null> => {
    setBusy(true);
    try {
      return await fn();
    } catch (err) {
      if (!onError || onError(err) !== true) baseUI.showError(err);
      return null;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, run };
}
