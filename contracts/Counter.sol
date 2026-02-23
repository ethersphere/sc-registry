// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

contract Counter {
    uint256 public count;

    event Increment(uint256 by);

    function inc() external {
        count++;
        emit Increment(1);
    }

    function incBy(uint256 x) external {
        count += x;
        emit Increment(x);
    }

    function dec() external {
        count--;
    }
}
