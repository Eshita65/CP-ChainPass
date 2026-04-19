import { useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi'
import { contractAddress, abi } from '../abi'

/**
 * Reusable write hook.
 * Returns a `write(functionName, args, value?)` dispatcher
 * plus full transaction lifecycle state.
 */
export function useContractWrite() {
  const { writeContract, data: hash, isPending, error, reset } = useWriteContract()

  const { isLoading: isConfirming, isSuccess: isConfirmed } =
    useWaitForTransactionReceipt({ hash })

  const write = (functionName, args, value) =>
    writeContract({
      address: contractAddress,
      abi,
      functionName,
      args,
      ...(value !== undefined ? { value } : {}),
    })

  return { write, hash, isPending, isConfirming, isConfirmed, error, reset }
}

/**
 * Reusable read hook.
 * Pass `opts.query.enabled` to gate the query on user input.
 */
export function useContractRead(functionName, args = [], opts = {}) {
  return useReadContract({
    address: contractAddress,
    abi,
    functionName,
    args,
    ...opts,
  })
}
