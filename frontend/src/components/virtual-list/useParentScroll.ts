import { useCallback, useEffect, useLayoutEffect, useState, type RefObject } from 'react'
import { getPageScale } from '@/lib/pageZoom'

export const VIRTUAL_LIST_THRESHOLD = 100

function findVerticalScrollParent(element: HTMLElement | null): HTMLElement | null {
  let current = element?.parentElement ?? null
  while (current) {
    const overflowY = window.getComputedStyle(current).overflowY
    if (/(auto|scroll|overlay)/.test(overflowY) && current.scrollHeight > current.clientHeight) {
      return current
    }
    current = current.parentElement
  }
  return null
}

export function useParentScroll(
  containerRef: RefObject<HTMLElement>,
  enabled: boolean,
) {
  const [scrollMargin, setScrollMargin] = useState(0)

  const getScrollElement = useCallback(
    () => enabled ? findVerticalScrollParent(containerRef.current) : null,
    [containerRef, enabled],
  )

  const updateScrollMargin = useCallback(() => {
    if (!enabled || !containerRef.current) return
    const scrollElement = getScrollElement()
    if (!scrollElement) return

    const containerRect = containerRef.current.getBoundingClientRect()
    const scrollRect = scrollElement.getBoundingClientRect()
    // #root 上有 transform: scale(z)（设置→系统→界面缩放）。getBoundingClientRect
    // 返回视觉坐标（已乘 z），而 scrollTop 是布局坐标（未乘 z）。两者直接相加会让
    // scrollMargin 随滚动线性漂移 ≈ (1-z)·scrollTop，虚拟列表据此算出的行区间整体
    // 错位，表现为下滑越深、列表顶部空白越大。必须先除以 z 还原成布局坐标。
    const scale = getPageScale() || 1
    const next = (containerRect.top - scrollRect.top) / scale + scrollElement.scrollTop
    setScrollMargin(current => Math.abs(current - next) < 0.5 ? current : next)
  }, [containerRef, enabled, getScrollElement])

  useLayoutEffect(updateScrollMargin)

  useEffect(() => {
    if (!enabled) return
    const scrollElement = getScrollElement()
    if (!scrollElement || !containerRef.current) return

    const observer = new ResizeObserver(updateScrollMargin)
    observer.observe(containerRef.current)
    observer.observe(scrollElement)
    window.addEventListener('resize', updateScrollMargin)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', updateScrollMargin)
    }
  }, [containerRef, enabled, getScrollElement, updateScrollMargin])

  return { getScrollElement, scrollMargin }
}
