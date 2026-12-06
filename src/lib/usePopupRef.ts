import { useCallback, useState, type Ref } from 'react';

/** Points the panel at Pharos and at the consumer's own `ref`, keeping its cleanup. */
export function usePopupRef(
  ref: Ref<HTMLDivElement> | undefined,
): [HTMLDivElement | null, (node: HTMLDivElement | null) => () => void] {
  const [popup, setPopup] = useState<HTMLDivElement | null>(null);
  const setPopupRef = useCallback(
    function setPopupRef(node: HTMLDivElement | null) {
      setPopup(node);
      let cleanupConsumerRef: () => void = function noConsumerRef() {};
      if (typeof ref === 'function') {
        const cleanup = ref(node);
        cleanupConsumerRef =
          typeof cleanup === 'function'
            ? cleanup
            : function clearCallbackRef() {
                ref(null);
              };
      } else if (ref) {
        ref.current = node;
        cleanupConsumerRef = function clearObjectRef() {
          ref.current = null;
        };
      }
      return function detachPopup() {
        setPopup(null);
        cleanupConsumerRef();
      };
    },
    [ref],
  );
  return [popup, setPopupRef];
}
