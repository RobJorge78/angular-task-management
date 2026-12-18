package com.taskflow.backend.repository;

import com.taskflow.backend.entity.Project;

import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ProjectRepository extends JpaRepository<Project, Long> {

    List<Project> findAllByOwner_Id(Long ownerId, Sort sort);

    Optional<Project> findByIdAndOwner_Id(Long id, Long ownerId);
}
