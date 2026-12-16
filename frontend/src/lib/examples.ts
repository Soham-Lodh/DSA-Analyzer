import type { Language } from '../types'

const names: Record<Language, string> = {
  python: 'Python',
  c: 'C',
  cpp: 'C++',
  java: 'Java',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  go: 'Go',
  rust: 'Rust',
  csharp: 'C#',
  kotlin: 'Kotlin',
  swift: 'Swift',
  pseudocode: 'Pseudocode',
}
export const LANGUAGES = Object.entries(names).map(([value, label]) => ({ value, label }))
export const EXAMPLES: { id: string; name: string; language: Language; problem: string; code: string }[] = [
  {
    id: 'binary',
    name: 'Binary search',
    language: 'python',
    problem: 'Find a target in a sorted ascending list. Return its index or −1.',
    code: `def binary_search(nums, target):
    low, high = 0, len(nums) - 1
    while low <= high:
        mid = (low + high) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return -1`,
  },
  {
    id: 'pairs',
    name: 'Two sum',
    language: 'javascript',
    problem: 'Find two distinct indices whose values sum to the target.',
    code: `function twoSum(nums, target) {
  const seen = new Map()
  for (const [i, x] of nums.entries()) {
    if (seen.has(target - x)) {
      return [seen.get(target - x), i]
    }
    seen.set(x, i)
  }
  return []
}`,
  },
  {
    id: 'max',
    name: 'Maximum subarray',
    language: 'cpp',
    problem: 'Find the largest sum of a contiguous subarray in a nonempty vector.',
    code: `#include <algorithm>
#include <vector>
long long bestSum(const std::vector<int>& a) {
    long long sum = 0, best = a.front();
    for (int x : a) {
        sum = std::max(0LL, sum) + x;
        best = std::max(sum, best);
    }
    return best;
}`,
  },
  {
    id: 'gcd',
    name: 'Euclidean algorithm',
    language: 'go',
    problem: 'Compute the greatest common divisor of two positive integers.',
    code: `func gcd(a, b int) int {
    for b != 0 {
        a, b = b, a % b
    }
    return a
}`,
  },
]
