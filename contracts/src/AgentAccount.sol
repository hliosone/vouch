// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC1271} from "@openzeppelin/contracts/interfaces/IERC1271.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

interface IUSDC {
    function DOMAIN_SEPARATOR() external view returns (bytes32);
}

contract AgentAccount is IERC1271 {
    using SafeERC20 for IERC20;

    struct Policy {
        uint256 perTxCap;
        uint256 budget;
        uint64 expiresAt;
        address[] payees;
    }

    struct Authorization {
        address to;
        uint256 value;
        uint256 validAfter;
        uint256 validBefore;
        bytes32 nonce;
    }

    error NotOwner();
    error ZeroSigner();

    uint8 public constant OK = 0;
    uint8 public constant REVOKED = 1;
    uint8 public constant EXPIRED = 2;
    uint8 public constant PAYEE_NOT_ALLOWED = 3;
    uint8 public constant OVER_PER_TX_CAP = 4;
    uint8 public constant OVER_BUDGET = 5;
    bytes32 public constant TRANSFER_WITH_AUTHORIZATION_TYPEHASH = keccak256(
        "TransferWithAuthorization(address from,address to,uint256 value,uint256 validAfter,uint256 validBefore,bytes32 nonce)"
    );

    address public immutable owner;
    address public immutable usdc;
    address public signer;
    bool public revoked;
    uint256 public funded;
    uint256 public agentId;
    mapping(bytes32 => bool) public delegated;
    Policy private _policy;
    mapping(address => bool) private _payees;

    event PolicySet(Policy p);
    event SignerSet(address signer);
    event DelegatedSet(bytes32 leaf, bool on);
    event AgentIdSet(uint256 agentId);
    event RevokedSet(bool on);
    event Funded(uint256 amount);
    event Withdrawn(uint256 amount);

    constructor(address usdc_, address owner_, address signer_, Policy memory p, bytes32[] memory delegatedLeaves) {
        if (signer_ == address(0)) revert ZeroSigner();
        usdc = usdc_;
        owner = owner_;
        signer = signer_;
        _setPolicy(p);
        for (uint256 i; i < delegatedLeaves.length; ++i) {
            delegated[delegatedLeaves[i]] = true;
        }
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    function policy() external view returns (Policy memory) {
        return _policy;
    }

    function setPolicy(Policy calldata p) external onlyOwner {
        _setPolicy(p);
        emit PolicySet(p);
    }

    function _setPolicy(Policy memory p) internal {
        for (uint256 i; i < _policy.payees.length; ++i) {
            delete _payees[_policy.payees[i]];
        }
        _policy = p;
        for (uint256 i; i < p.payees.length; ++i) {
            _payees[p.payees[i]] = true;
        }
    }

    function setSigner(address newSigner) external onlyOwner {
        if (newSigner == address(0)) revert ZeroSigner();
        signer = newSigner;
        emit SignerSet(newSigner);
    }

    function setDelegated(bytes32 leaf, bool on) external onlyOwner {
        delegated[leaf] = on;
        emit DelegatedSet(leaf, on);
    }

    function setAgentId(uint256 newAgentId) external onlyOwner {
        agentId = newAgentId;
        emit AgentIdSet(newAgentId);
    }

    function setRevoked(bool on) external onlyOwner {
        revoked = on;
        emit RevokedSet(on);
    }

    function fund(uint256 amount) external onlyOwner {
        IERC20(usdc).safeTransferFrom(owner, address(this), amount);
        funded += amount;
        emit Funded(amount);
    }

    function withdraw(uint256 amount) external onlyOwner {
        funded -= amount < funded ? amount : funded;
        IERC20(usdc).safeTransfer(owner, amount);
        emit Withdrawn(amount);
    }

    function spent() public view returns (uint256) {
        uint256 balance = IERC20(usdc).balanceOf(address(this));
        return funded > balance ? funded - balance : 0;
    }

    function check(address to, uint256 value, uint256 validBefore) public view returns (uint8) {
        if (revoked) return REVOKED;
        if (block.timestamp > _policy.expiresAt || validBefore > _policy.expiresAt) return EXPIRED;
        if (!_payees[to]) return PAYEE_NOT_ALLOWED;
        if (value > _policy.perTxCap) return OVER_PER_TX_CAP;
        if (value > _policy.budget || spent() > _policy.budget - value) return OVER_BUDGET;
        return OK;
    }

    function isValidSignature(bytes32 hash, bytes calldata signature) external view override returns (bytes4) {
        (bool decoded, Authorization memory a, bytes memory agentSig) = _decode(signature);
        if (!decoded) return 0xffffffff;
        bytes32 structHash = keccak256(abi.encode(
            TRANSFER_WITH_AUTHORIZATION_TYPEHASH, address(this), a.to, a.value, a.validAfter, a.validBefore, a.nonce
        ));
        bytes32 digest = keccak256(abi.encodePacked(hex"1901", IUSDC(usdc).DOMAIN_SEPARATOR(), structHash));
        if (digest != hash) return 0xffffffff;
        (address recovered, ECDSA.RecoverError err,) = ECDSA.tryRecover(hash, agentSig);
        if (err != ECDSA.RecoverError.NoError || recovered != signer) return 0xffffffff;
        if (check(a.to, a.value, a.validBefore) != OK) return 0xffffffff;
        return IERC1271.isValidSignature.selector;
    }

    function _decode(bytes calldata signature)
        private
        pure
        returns (bool valid, Authorization memory a, bytes memory agentSig)
    {
        if (signature.length < 224) return (false, a, agentSig);
        uint256 toWord;
        uint256 offset;
        assembly ("memory-safe") {
            toWord := calldataload(signature.offset)
            offset := calldataload(add(signature.offset, 160))
        }
        if (toWord > type(uint160).max || offset < 192 || offset % 32 != 0) return (false, a, agentSig);
        if (offset > signature.length - 32) return (false, a, agentSig);
        uint256 length;
        assembly ("memory-safe") {
            length := calldataload(add(signature.offset, offset))
        }
        uint256 start = offset + 32;
        if (length > signature.length - start || length != 65) return (false, a, agentSig);
        a = abi.decode(signature[:160], (Authorization));
        agentSig = signature[start:start + length];
        return (true, a, agentSig);
    }
}
