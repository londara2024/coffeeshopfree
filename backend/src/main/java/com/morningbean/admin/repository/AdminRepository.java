package com.morningbean.admin.repository;

import com.morningbean.domain.Admin;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AdminRepository extends JpaRepository<Admin, Long> {
    Optional<Admin> findByEmailIgnoreCase(String email);

    @org.springframework.data.jpa.repository.Query("select a.tokenVersion from Admin a where a.id = :id")
    Optional<Integer> findTokenVersion(@org.springframework.data.repository.query.Param("id") Long id);
}
