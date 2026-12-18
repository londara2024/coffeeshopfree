package com.morningbean.auth.repository;

import com.morningbean.domain.PasswordResetOtp;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PasswordResetOtpRepository extends JpaRepository<PasswordResetOtp, Long> {
    Optional<PasswordResetOtp> findFirstByShopIdAndUsedAtIsNullOrderByCreatedAtDescIdDesc(Long shopId);

    Optional<PasswordResetOtp> findByIdAndShopId(Long id, Long shopId);
}
